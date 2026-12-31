import { CodeDebugger } from "./debuggers/debugger";
import {
    STRUCTURE_TYPE,
    VALUE_TYPE,
    COMPARISON_OPERATOR,
    MATH_OPERATOR,
    Statement,
    Context,
    ContextVariables,
    CompiledFunctionValue,
    NoopStatement,
    Value,
    PathStatement,
    VariableStatement,
    ClassValue,
    COMPARISON_GROUP_OPERATOR,
    LanguageSettings,
} from "./types";
import { validate } from "./validator";

const DEFAULT_SETTINGS: LanguageSettings = {
    treatEmptyListAsFalse: false,
    throwOnBadListIndex: false,
    enforceFunctionParamCount: false,
};

export class Executor {
    private context: Context;
    private code: Statement[] | Statement;
    private debugger: CodeDebugger | undefined;
    private settings: LanguageSettings;

    constructor(
        code: Statement[] | Statement,
        globalContext: Context = { variables: {} },
        settings: LanguageSettings | undefined = undefined,
    ) {
        this.context = {
            variables: {},
            parent: globalContext,
        };
        validate(code);
        this.code = code;
        this.settings = {
            ...DEFAULT_SETTINGS,
            ...settings,
        };
    }

    setDebugger(codeDebugger: CodeDebugger) {
        this.debugger = codeDebugger;
    }

    static createContext(variables: Record<string, unknown>, functions: Record<string, Function>): Context {
        const newVariables: ContextVariables = {};
        for (const key in variables) {
            if (typeof variables[key] === 'string') {
                newVariables[key] = {
                    type: VALUE_TYPE.STRING,
                    value: variables[key] as string,
                };
            } else if (typeof variables[key] === 'number') {
                newVariables[key] = {
                    type: VALUE_TYPE.NUMBER,
                    value: variables[key] as number,
                };
            } else {
                throw new Error(`Invalid type for variable ${typeof variables[key]}`);
            }
        }

        for (const name in functions) {
            newVariables[name] = {
                type: VALUE_TYPE.FUNCTION,
                rawFn: functions[name],
            };
        }
        return {
            variables: newVariables,
        };
    }

    async execute() {
        const executeCode = Array.isArray(this.code) ? this.code : [this.code];
        let result = null;

        // run through all function creations to pre-populate the context
        for (const node of executeCode) {
            if (node.type === STRUCTURE_TYPE.FUNCTION) {
                const functionName = node.name;

                const funcData: CompiledFunctionValue = {
                    type: VALUE_TYPE.FUNCTION,
                    parameters: node.parameters,
                    children: node.children,
                    context: this.context,
                };

                if (!functionName) {
                    return funcData;
                }

                this.context.variables[functionName] = {
                    ...funcData,
                    name: functionName,
                };
                // don't process this again during further loops
                (node as unknown as NoopStatement).type = STRUCTURE_TYPE.NOOP;
            }
        }
        for (const node of executeCode) {
            result = await this.executeNode(node, this.context);
        }
        return result;
    }

    async executeNode(node: Statement, context: Context): Promise<Value> {
        const type = node.type;
        if (this.debugger) {
            await this.debugger.debugStatement(node, context);
        }
        if (type === STRUCTURE_TYPE.ASSIGNMENT) {
            let value = await this.executeNode(node.right, context);
            const left = await this.executeNode(node.left, context);

            if (value.type === VALUE_TYPE.VARIABLE) {
                value = this.findInContext(context, value.value);
            }

            if (left.type === VALUE_TYPE.VARIABLE) {
                if (node.declaration) {
                    // error if the variable already exists at THIS LEVEL of the context
                    if (context.variables[left.value]) {
                        throw new Error(`Attempt to redeclare variable ${left.value} is invalid`);
                    }

                    // create at this context level
                    context.variables[left.value] = value;
                } else {
                    // attempt to find an existing variable in the context. findInContxt will look at this level first, so if we did shadow this variable earlier we will overwrite it instead of the parent.
                    try {
                        const existing = this.findInContext(context, left.value);
                        // copy all the properties of our new value to the existing value that belongs to this variable
                        Object.assign(existing, value);
                    } catch(e) {
                        context.variables[left.value] = value;
                    }
                }
            } else {
                throw new Error(`Invalid left hand of assignment: ${left.type}`);
            }
            return { type: VALUE_TYPE.NULL };
        } else if (type === STRUCTURE_TYPE.VARIABLE) {
            return {
                type: VALUE_TYPE.VARIABLE,
                value: node.name,
            };
        } else if (type === STRUCTURE_TYPE.NUMBER) {
            return {
                type: VALUE_TYPE.NUMBER,
                value: node.value,
            };
        } else if (type === STRUCTURE_TYPE.STRING) {
            return {
                type: VALUE_TYPE.STRING,
                value: node.value,
            };
        } else if (type === STRUCTURE_TYPE.FUNCTION_CALL) {
            let funcData = await this.executeNode(node.name, context);
            let name;
            if (funcData.type === VALUE_TYPE.VARIABLE) {
                name = funcData.value;
                funcData = this.findInContext(context, funcData.value);
            } else {
                // TODO: this is fragile, figure out why we do this and see about fixing it. this might just be debug.
                const pathNode = (node.name as PathStatement);
                name = (pathNode.left as VariableStatement).name + "." + pathNode.path.join(".")
            }

            if (funcData.type !== VALUE_TYPE.FUNCTION) {
                throw new Error(`${name} is not a function`);
            }

            const functionArguments = [];
            for (const arg of node.arguments) {
                const argResult = await this.executeNode(arg, context);
                functionArguments.push(this.getInternalValueFor(context, argResult));
            }
            let result = null;
            if ("rawFn" in funcData && funcData.rawFn) {
                result = await funcData.rawFn([...functionArguments], context);
            } else {
                const compiledFuncData = funcData as CompiledFunctionValue;
                const paramData: Record<string, Value> = {};
                
                if (this.settings.enforceFunctionParamCount && functionArguments.length !== compiledFuncData.parameters.length) {
                    throw new Error(`Function ${compiledFuncData.name} expects ${compiledFuncData.parameters.length} arguments, but received ${functionArguments.length}`);
                }
                for (let i = 0; i < compiledFuncData.parameters.length; i++) {
                    const paramName = await this.executeNode(compiledFuncData.parameters[i], context);
                    if (paramName.type !== VALUE_TYPE.VARIABLE) {
                        throw new Error(`Invalid parameter name type: ${paramName.type}`);
                    }
                    const data = functionArguments[i];
                    paramData[paramName.value] = data;
                }

                const childContext = {
                    parent: compiledFuncData.context,
                    variables: {
                        ...paramData,
                    },
                };
                for (const child of compiledFuncData.children) {
                    const childResult = await this.executeNode(child, childContext);
                    if (childResult?.type === VALUE_TYPE.RETURN_VALUE) {
                        // we actually want to return the return value here, not the actual result
                        // which is of type return_value
                        result = childResult.value;
                        // execute no more
                        break;
                    }
                }
            }

            if (!result) {
                return {
                    type: VALUE_TYPE.NULL,
                };
            }

            return result;
        } else if (type === STRUCTURE_TYPE.COMPARISON) {
            const left = await this.executeNode(node.left, context);
            const right = await this.executeNode(node.right, context);
            const operator = node.operator;

            const leftValue = this.getValueFor(context, left);
            const rightValue = this.getValueFor(context, right);

            const leftBoolean = this.getValueAsTruthyFalsy(context, left);
            const rightBoolean = this.getValueAsTruthyFalsy(context, right);

            let result = false;
            if (operator === COMPARISON_OPERATOR.EQUAL) {
                result = leftBoolean === rightBoolean;
            } else if (operator === COMPARISON_OPERATOR.NOT_EQUAL) {
                result = leftBoolean !== rightBoolean;
            } else if (operator === COMPARISON_OPERATOR.GREATER_THAN) {
                if (leftValue === null || rightValue === null) {
                    throw new Error(`Cannot do greater than comparison on null`);
                }
                result = leftValue > rightValue;
            } else if (operator === COMPARISON_OPERATOR.LESS_THAN) {
                if (leftValue === null || rightValue === null) {
                    throw new Error(`Cannot do less than comparison on null`);
                }
                result = leftValue < rightValue;
            } else if (operator === COMPARISON_OPERATOR.GREATER_THAN_OR_EQUAL) {
                if (leftValue === null || rightValue === null) {
                    throw new Error(`Cannot do greater than or equal comparison on null`);
                }
                result = leftValue >= rightValue;
            } else if (operator === COMPARISON_OPERATOR.LESS_THAN_OR_EQUAL) {
                if (leftValue === null || rightValue === null) {
                    throw new Error(`Cannot do less than or equal comparison on null`);
                }
                result = leftValue <= rightValue;
            }

            return {
                type: VALUE_TYPE.BOOLEAN,
                value: result,
            };
        } else if (type === STRUCTURE_TYPE.CONDITIONAL) {
            const condition = await this.executeNode(node.condition, context);
            const valid = this.getValueAsTruthyFalsy(context, condition);
            if (valid) {
                const childContext = {
                    parent: context,
                    variables: {},
                };
                for (const child of node.children) {
                    const result = await this.executeNode(child, childContext);
                    if (result && result.type === VALUE_TYPE.RETURN_VALUE) {
                        return result;
                    }
                }
                return {
                    type: VALUE_TYPE.BOOLEAN,
                    value: true,
                };
            }
            return {
                type: VALUE_TYPE.BOOLEAN,
                value: false,
            };
        } else if (type === STRUCTURE_TYPE.CONDITIONAL_GROUP) {
            for (const child of node.children) {
                const result = await this.executeNode(child, context);
                if (result.type === VALUE_TYPE.RETURN_VALUE) {
                    // immediately quit the group
                    return result;
                }
                if (this.getValueAsTruthyFalsy(context, result)) {
                    // found one that matched
                    break;
                }
            }

            if (node.finally) {
                await this.executeNode(node.finally, context);
            }
        } else if (type === STRUCTURE_TYPE.FUNCTION) {
            const functionName = node.name;

            const funcData = {
                type: VALUE_TYPE.FUNCTION,
                parameters: node.parameters,
                children: node.children,
                context,
            };

            if (!functionName) {
                return funcData;
            }

            context.variables[functionName] = {
                ...funcData,
                name: functionName,
            };

            return funcData;
        } else if (type === STRUCTURE_TYPE.BLOCK) {
            const childContext = {
                parent: context,
                variables: {},
            };
            for (const child of node.children) {
                const result = await this.executeNode(child, childContext);
                if (result?.type === VALUE_TYPE.RETURN_VALUE) {
                    return result;
                }
            }
        } else if (type === STRUCTURE_TYPE.LOOP) {
            const preContext = {
                parent: context,
                variables: {},
            };

            if (node.pre) {
                await this.executeNode(node.pre, preContext);
            }

            while (true) {
                const result = await this.executeNode(node.condition, preContext);
                if (!this.getValueAsTruthyFalsy(context, result)) {
                    break;
                }

                const childContext = {
                    parent: preContext,
                    variables: {},
                };

                for (const child of node.children) {
                    const result = await this.executeNode(child, childContext);
                    if (result?.type === VALUE_TYPE.RETURN_VALUE) {
                        return result;
                    }
                }

                if (node.post) {
                    await this.executeNode(node.post, preContext);
                }
            }
        } else if (type === STRUCTURE_TYPE.MATH) {
            const left = await this.executeNode(node.left, context);
            const right = await this.executeNode(node.right, context);
            const operator = node.operator;

            const leftValue = this.getValueFor(context, left);
            const rightValue = this.getValueFor(context, right);

            if (leftValue === null || rightValue === null) {
                throw new Error(`Cannot perform math on null value`);
            }
            if (typeof leftValue === "string" || typeof rightValue === "string") {
                throw new Error(`Cannot perform math on string value`);
            }
            if (typeof leftValue === "boolean" || typeof rightValue === "boolean") {
                throw new Error(`Cannot perform math on bool value`);
            }

            let result = null;
            if (operator === MATH_OPERATOR.ADD) {
                result = leftValue + rightValue;
            } else if (operator === MATH_OPERATOR.SUBTRACT) {
                result = leftValue - rightValue;
            } else if (operator === MATH_OPERATOR.MULTIPLY) {
                result = leftValue * rightValue;
            } else if (operator === MATH_OPERATOR.DIVIDE) {
                result = leftValue / rightValue;
            } else if (operator === MATH_OPERATOR.MODULO) {
                result = leftValue % rightValue;
            } else {
                throw new Error(`Unknown math operator ${operator as string}`);
            }

            return {
                type: VALUE_TYPE.NUMBER,
                value: result,
            };
        } else if (type === STRUCTURE_TYPE.OBJECT) {
            const result: Record<string, Value> = {};
            for (const property in node.properties) {
                result[property] = await this.executeNode(node.properties[property], context);
            }
            return {
                type: VALUE_TYPE.OBJECT,
                value: result,
            };
        } else if (type === STRUCTURE_TYPE.PATH) {
            const left = await this.executeNode(node.left, context);
            let current = left;

            if (current.type === VALUE_TYPE.VARIABLE) {
                current = this.findInContext(context, current.value);
            }

            const path = [...node.path];
            while (path.length > 0) {
                const key = path.shift() as string;
                if (current.type === VALUE_TYPE.OBJECT) {
                    if (current.value[key]) {
                        current = current.value[key];
                    } else {
                        throw new Error(`Invalid path: ${key}`);
                    }
                } else if (current.type === VALUE_TYPE.CLASS) {
                    if (current.functions[key]) {
                        current = current.functions[key];
                    } else {
                        throw new Error(`Invalid path: ${key}`);
                    }
                } else {
                    throw new Error(`Path on unknown value type: ${current.type}`);
                }
            }
            return current;
        } else if (type === STRUCTURE_TYPE.NOOP) {
            // nothing, noop
        } else if (type === STRUCTURE_TYPE.RETURN) {
            let value: Value = { type: VALUE_TYPE.NULL };
            if (node.children.length > 0) {
                value = await this.executeNode(node.children[0], context);
            }

            value = this.getInternalValueFor(context, value);

            return {
                type: VALUE_TYPE.RETURN_VALUE,
                value: value,
            };
        } else if (type === STRUCTURE_TYPE.CLASS) {
            const className = node.name;

            const data: ClassValue = {
                type: VALUE_TYPE.CLASS,
                context,
                functions: {},
                name: className,
            };

            // find all our functions
            const process = async (children: Statement[]) => {
                for (const child of children) {
                    if (child.type === STRUCTURE_TYPE.FUNCTION) {
                        const resultFunction = await this.executeNode(child, context) as CompiledFunctionValue;
                        const name = child.name;
                        if (!name) {
                            throw new Error(`All functions inside of classes must have a name`);
                        }
                        data.functions[name] = resultFunction;
                    } else if (child.type === STRUCTURE_TYPE.BLOCK) {
                        process(child.children);
                    } else {
                        throw new Error(`Unexpected node type in class: ${child.type}`);
                    }
                }
            }

            await process(node.children);

            context.variables[className] = data;
        } else if (type === STRUCTURE_TYPE.COMMENT) {
            // no-op
        } else if (type === STRUCTURE_TYPE.RAW) {
            throw new Error(`Executor cannot handle RAW nodes`);
        } else if (type === STRUCTURE_TYPE.LIST) {
            const items: Value[] = [];
            for (const child of node.children) {
                items.push(await this.executeNode(child, context));
            }
            return {
                type: VALUE_TYPE.LIST,
                items,
            };
        } else if (type === STRUCTURE_TYPE.LIST_ACCESS) {
            let left = await this.executeNode(node.left, context);

            if (left.type === VALUE_TYPE.VARIABLE) {
                left = this.findInContext(context, left.value);
            }

            if (left.type !== VALUE_TYPE.LIST) {
                throw new Error(`LIST_ACCESS expects a LIST`);
            }

            const index = await this.executeNode(node.index, context);
            const value = this.getInternalValueFor(context, index);
            if (value.type !== VALUE_TYPE.NUMBER) {
                throw new Error(`LIST_ACCESS index expects a NUMBER`);
            }

            if (Math.floor(value.value) !== value.value) {
                throw new Error(`List index must be a whole number`);
            }

            if (this.settings.throwOnBadListIndex && (value.value < 0 || value.value >= left.items.length)) {
                throw new Error(`List index out of bounds`);
            }

            const item = left.items[value.value];
            if (!item) {
                return { type: VALUE_TYPE.NULL };
            }
            return item;
        } else if (type === STRUCTURE_TYPE.COMPARISON_GROUP) {
            const left = await this.executeNode(node.left, context);
            const right = await this.executeNode(node.right, context);
            const operator = node.operator;

            const leftValue = this.getValueAsTruthyFalsy(context, left);
            const rightValue = this.getValueAsTruthyFalsy(context, right);

            let result: boolean = false;
            if (operator === COMPARISON_GROUP_OPERATOR.AND) {
                result = (leftValue) && (rightValue);
            } else if (operator === COMPARISON_GROUP_OPERATOR.OR) {
                result = (leftValue) || (rightValue);
            } else {
                throw new Error(`Unknown comparison group operator ${operator}`);
            }

            return { type: VALUE_TYPE.BOOLEAN, value: result };
        } else if (type === STRUCTURE_TYPE.NEGATE) {
            const result = await this.executeNode(node.child, context);
            const value = await this.getValueAsTruthyFalsy(context, result);

            return { type: VALUE_TYPE.BOOLEAN, value: !value };
        } else if (type === STRUCTURE_TYPE.FOR_OF) {
            const preContext = {
                parent: context,
                variables: {},
            };

            const inputNode = await this.executeNode(node.input, context);
            const input = this.getInternalValueFor(context, inputNode);

            if (input.type !== VALUE_TYPE.LIST) {
                throw new Error(`Expected list in FOR_OF, got ${input.type}`);
            }

            const variableNode = await this.executeNode(node.variable, context);
            if (variableNode.type !== VALUE_TYPE.VARIABLE) {
                throw new Error(`Expected variable name for "variable" in FOR_OF, got ${variableNode.type}`);
            }

            const variable = await variableNode.value;

            for (const item of input.items) {
                // in this case we create the "loop" variable each time.
                const childContext = {
                    parent: preContext,
                    variables: {
                        [variable]: item,
                    },
                };

                for (const child of node.children) {
                    const result = await this.executeNode(child, childContext);
                    if (result?.type === VALUE_TYPE.RETURN_VALUE) {
                        return result;
                    }
                }
            }
        }  else {
            throw new Error(`Unknown node type: ${type as string}`);
        }

        return {
            type: VALUE_TYPE.NULL,
        };
    }

    findInContext(context: Context, variable: string): Value {
        if (context.variables?.[variable]) {
            return context.variables[variable];
        } else if (context.parent) {
            return this.findInContext(context.parent, variable);
        } else {
            throw new Error(`Variable ${variable} not found`);
        }
    }

    getTopLevelContext() {
        return this.context;
    }

    getValueFor(context: Context, variable: Value): string | number | boolean | null {
        switch (variable.type) {
            case VALUE_TYPE.BOOLEAN:
            case VALUE_TYPE.NUMBER:
            case VALUE_TYPE.STRING:
                return variable.value;
            case VALUE_TYPE.NULL:
                return null;
            case VALUE_TYPE.VARIABLE:
                return this.getValueFor(context, this.findInContext(context, variable.value));
            case VALUE_TYPE.FUNCTION:
                return `__FUNCTION__`;
            case VALUE_TYPE.OBJECT:
                return `__OBJECT__`;
            case VALUE_TYPE.LIST:
                return `__LIST__`;
            case VALUE_TYPE.RETURN_VALUE:
                return this.getValueFor(context, variable.value);
            default:
                throw new Error(`Unknow value type ${variable.type}`);
        }
    }

    getInternalValueFor(context: Context, variable: Value): Value {
        switch (variable.type) {
            case VALUE_TYPE.BOOLEAN:
            case VALUE_TYPE.NUMBER:
            case VALUE_TYPE.STRING:
            case VALUE_TYPE.NULL:
                return {...variable};
            case VALUE_TYPE.FUNCTION:
            case VALUE_TYPE.OBJECT:
            case VALUE_TYPE.LIST:
                return variable;
            case VALUE_TYPE.VARIABLE:
                return this.getInternalValueFor(context, this.findInContext(context, variable.value));
            case VALUE_TYPE.RETURN_VALUE:
                return this.getInternalValueFor(context, variable.value);
            default:
                throw new Error(`Unknow value type ${variable.type}`);
        }
    }

    getValueAsTruthyFalsy(context: Context, variable: Value): boolean {
        const internalValue = this.getInternalValueFor(context, variable);

        switch (internalValue.type) {
            case VALUE_TYPE.BOOLEAN:
            case VALUE_TYPE.NUMBER:
            case VALUE_TYPE.STRING:
                return internalValue.value as boolean;
            case VALUE_TYPE.NULL:
                return false;
            case VALUE_TYPE.FUNCTION:
            case VALUE_TYPE.OBJECT:
                return true;
            case VALUE_TYPE.LIST:
                if (this.settings?.treatEmptyListAsFalse) {
                    return internalValue.items.length > 0;
                }
                return true;
            // internalValueFor should never return these
            case VALUE_TYPE.RETURN_VALUE:
            case VALUE_TYPE.VARIABLE:
            default:
                throw new Error(`Unexpected value type ${variable.type}`);
        }
    }
}