export const STRUCTURE_TYPE = {
    ASSIGNMENT: "assignment",
    VARIABLE: "variable",
    NUMBER: "number",
    STRING: "string",
    FUNCTION_CALL: "function_call",
    FUNCTION: "function",
    COMPARISON: "comparison",
    COMPARISON_GROUP: "comparison_group",
    CONDITIONAL: "conditional",
    CONDITIONAL_GROUP: "conditional_group",
    BLOCK: "block",
    LOOP: "loop",
    MATH: "math",
    OBJECT: "object",
    PATH: "path",
    NOOP: "noop",
    RETURN: "return",
    CLASS: "class",
    COMMENT: "comment",
    RAW: "raw",
    LIST: "list",
    LIST_ACCESS: "list_access",
    NEGATE: "negate",
    FOR_OF: "for_of",
} as const;

export type StructureType = (typeof STRUCTURE_TYPE)[keyof typeof STRUCTURE_TYPE];

export const COMPARISON_GROUP_OPERATOR = {
    AND: "and",
    OR: "or",
}

export type ComparisonGroupOperator = (typeof COMPARISON_GROUP_OPERATOR)[keyof typeof COMPARISON_GROUP_OPERATOR];

export const COMPARISON_OPERATOR = {
    EQUAL: "equal",
    NOT_EQUAL: "not_equal",
    GREATER_THAN: "gt",
    LESS_THAN: "lt",
    GREATER_THAN_OR_EQUAL: "gte",
    LESS_THAN_OR_EQUAL: "lte",
} as const;

export type ComparisonOperator = (typeof COMPARISON_OPERATOR)[keyof typeof COMPARISON_OPERATOR];

export const VALUE_TYPE = {
    STRING: "string",
    NUMBER: "number",
    FUNCTION: "function",
    NULL: "null",
    BOOLEAN: "boolean",
    VARIABLE: "variable",
    OBJECT: "object",
    RETURN_VALUE: "return_value",
    CLASS: "class",
    LIST: "list",
} as const;

export type ValueType = (typeof VALUE_TYPE)[keyof typeof VALUE_TYPE];

export const MATH_OPERATOR = {
    ADD: "add",
    SUBTRACT: "subtract",
    MULTIPLY: "multiply",
    DIVIDE: "divide",
    MODULO: "modulo",
} as const;

export type MathOperator = (typeof MATH_OPERATOR)[keyof typeof MATH_OPERATOR];

export type BaseValue = {
    type: ValueType;
}

export interface StringValue {
    type: typeof VALUE_TYPE.STRING;
    value: string;
}

export interface NumberValue {
    type: typeof VALUE_TYPE.NUMBER;
    value: number;
}

export interface RawFunctionValue {
    type: typeof VALUE_TYPE.FUNCTION;
    rawFn?: Function;
}

export interface CompiledFunctionValue {
    type: typeof VALUE_TYPE.FUNCTION;
    name?: string;
    parameters: Statement[];
    children: Statement[];
    context: Context;
}

export type FunctionValue = 
    | RawFunctionValue
    | CompiledFunctionValue
;

export interface NullValue {
    type: typeof VALUE_TYPE.NULL;
}

export interface VariableValue {
    type: typeof VALUE_TYPE.VARIABLE;
    value: string;
}

export interface ReturnValue {
    type: typeof VALUE_TYPE.RETURN_VALUE;
    value: Value;
}

export interface BoolValue {
    type: typeof VALUE_TYPE.BOOLEAN;
    value: boolean;
}

export interface ObjectValue {
    type: typeof VALUE_TYPE.OBJECT;
    value: Record<string, Value>;
}

export interface ClassValue {
    type: typeof VALUE_TYPE.CLASS;
    functions: Record<string, CompiledFunctionValue>;
    context: Context;
    name: string;
}

export interface ListValue {
    type: typeof VALUE_TYPE.LIST;
    items: Value[];
}

export type Value =
    | StringValue
    | NumberValue
    | FunctionValue
    | NullValue
    | VariableValue
    | ReturnValue
    | BoolValue
    | ObjectValue
    | ClassValue
    | ListValue
;

export type ContextVariables = Record<string, Value>;

export type ContextFunctions = Record<string, unknown>;

export type Context = {
  parent?: Context;
  variables: ContextVariables;
};

export type GlobalContext = Record<string, Function>;

export type BaseStatement = {
    type: StructureType;
}

export interface AssignmentStatement extends BaseStatement {
    type: typeof STRUCTURE_TYPE.ASSIGNMENT;
    left: Statement;
    right: Statement;
    declaration?: boolean;
}

export interface VariableStatement extends BaseStatement {
    type: typeof STRUCTURE_TYPE.VARIABLE;
    name: string;
}

export interface NumberStatement extends BaseStatement {
    type: typeof STRUCTURE_TYPE.NUMBER;
    value: number;
}

export interface StringStatement extends BaseStatement {
    type: typeof STRUCTURE_TYPE.STRING;
    value: string;
}

export interface FunctionCallStatement extends BaseStatement {
    type: typeof STRUCTURE_TYPE.FUNCTION_CALL;
    arguments: Statement[];
    name: Statement;
}

export interface ComparisonStatement extends BaseStatement {
    type: typeof STRUCTURE_TYPE.COMPARISON;
    left: Statement;
    right: Statement;
    operator: ComparisonOperator;
}

export interface ConditionalStatement extends BaseStatement {
    type: typeof STRUCTURE_TYPE.CONDITIONAL;
    condition: Statement;
    children: Statement[];
}

export interface ConditionalGroupStatement extends BaseStatement {
    type: typeof STRUCTURE_TYPE.CONDITIONAL_GROUP;
    children: Statement[];
    finally?: Statement;
}

export interface FunctionStatement extends BaseStatement {
    type: typeof STRUCTURE_TYPE.FUNCTION;
    parameters: Statement[];
    children: Statement[];
    name?: string;
}

export interface ReturnStatement extends BaseStatement {
    type: typeof STRUCTURE_TYPE.RETURN;
    children: Statement[];
}

export interface BlockStatement extends BaseStatement {
    type: typeof STRUCTURE_TYPE.BLOCK;
    children: Statement[];
}

export interface LoopStatement extends BaseStatement {
    type: typeof STRUCTURE_TYPE.LOOP;
    pre?: Statement;
    post?: Statement;
    condition: Statement;
    children: Statement[];
}

export interface MathStatement extends BaseStatement {
    type: typeof STRUCTURE_TYPE.MATH;
    left: Statement;
    right: Statement;
    operator: MathOperator;
}

export interface ObjectStatement extends BaseStatement {
    type: typeof STRUCTURE_TYPE.OBJECT;
    properties: { [key: string]: Statement };
}

export interface PathStatement extends BaseStatement {
    type: typeof STRUCTURE_TYPE.PATH;
    path: string[];
    left: Statement;
}

export interface ClassStatement extends BaseStatement {
    type: typeof STRUCTURE_TYPE.CLASS;
    name: string;
    children: Statement[];
}

export interface CommentStatement extends BaseStatement {
    type: typeof STRUCTURE_TYPE.COMMENT;
    comment: string;
}

export interface RawStatement extends BaseStatement {
    type: typeof STRUCTURE_TYPE.RAW;
    code: string;
}

export interface ListStatement extends BaseStatement {
    type: typeof STRUCTURE_TYPE.LIST;
    children: Statement[];
}

export interface ListAccessStatement extends BaseStatement {
    type: typeof STRUCTURE_TYPE.LIST_ACCESS;
    left: Statement;
    index: Statement;
}

export interface NoopStatement extends BaseStatement {
    type: typeof STRUCTURE_TYPE.NOOP;
}

export interface ComparisonGroupStatement extends BaseStatement {
    type: typeof STRUCTURE_TYPE.COMPARISON_GROUP;
    left: Statement;
    right: Statement;
    operator: ComparisonGroupOperator;
}

export interface NegateStatement extends BaseStatement {
    type: typeof STRUCTURE_TYPE.NEGATE;
    child: Statement;
}

export interface ForOfStatement extends BaseStatement {
    type: typeof STRUCTURE_TYPE.FOR_OF;
    input: Statement;
    variable: Statement;
    children: Statement[];
}

export type Statement = 
    | AssignmentStatement
    | VariableStatement
    | NumberStatement
    | StringStatement
    | FunctionCallStatement
    | ComparisonStatement
    | ConditionalStatement
    | ConditionalGroupStatement
    | FunctionStatement
    | ReturnStatement
    | BlockStatement
    | LoopStatement
    | MathStatement
    | ObjectStatement
    | PathStatement
    | ClassStatement
    | CommentStatement
    | RawStatement
    | ListStatement
    | ListAccessStatement
    | NoopStatement
    | ComparisonGroupStatement
    | NegateStatement
    | ForOfStatement
;

export type StatementWithDebug = Statement & { __debug: DebugData};

export type ParseContext = {
    line: string;
    file: string;
    startLineNum: number;
    endLineNum: number;
    lineCharNum: number;
    code: string;
    currentToken: string;
}

export type DebugData = ParseContext;

export type LanguageSettings = {
    treatEmptyListAsFalse?: boolean;
    throwOnBadListIndex?: boolean;
    enforceFunctionParamCount?: boolean;
}