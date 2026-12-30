import { CodeDebugger, DEBUG_KEY } from "./debuggers/debugger";
import { InternalStatement } from "./stateManager";
import {
    AssignmentStatement,
    ClassStatement,
    ComparisonOperator,
    ComparisonStatement,
    ConditionalStatement, 
    FunctionCallStatement,
    FunctionStatement,
    MathOperator,
    MathStatement,
    NumberStatement,
    ReturnStatement,
    Statement,
    VariableStatement,
    STRUCTURE_TYPE,
    ParseContext,
    StatementWithDebug,
} from "./types";

export const number = (value: number): NumberStatement => {
    return {
        type: STRUCTURE_TYPE.NUMBER,
        value,
    };
};
export const variable =(name: string): VariableStatement => {
    return {
        type: STRUCTURE_TYPE.VARIABLE,
        name,
    };
};
export const assign = (name: string, value: Statement, declaration?: boolean): AssignmentStatement => {
    return {
        type: STRUCTURE_TYPE.ASSIGNMENT,
        left: variable(name),
        right: value,
        declaration,
    };
};
export const callFunction = (name: Statement, args: Statement[]): FunctionCallStatement => {
    return {
        type: STRUCTURE_TYPE.FUNCTION_CALL,
        name,
        arguments: args,
    };
};
export const comparison = (left: Statement, right: Statement, operator: ComparisonOperator): ComparisonStatement => {
    return {
        type: STRUCTURE_TYPE.COMPARISON,
        left,
        right,
        operator,
    };
};
export const conditional = (condition: Statement, children: Statement[]): ConditionalStatement => {
    return {
        type: STRUCTURE_TYPE.CONDITIONAL,
        condition,
        children,
    };
};
export const createFunction = (name: string | undefined, parameters: Statement[], children: Statement[]): FunctionStatement => {
    return {
        type: STRUCTURE_TYPE.FUNCTION,
        name,
        parameters,
        children,
    };
};
export const math = (left: Statement, right: Statement, operator: MathOperator): MathStatement => {
    return {
        type: STRUCTURE_TYPE.MATH,
        left,
        right,
        operator,
    };
};
export const returnFn = (child: Statement): ReturnStatement => {
    return {
        type: STRUCTURE_TYPE.RETURN,
        children: child ? [child] : [],
    };
};
export const cls = (name: string, children: Statement[]): ClassStatement => {
    return {
        type: STRUCTURE_TYPE.CLASS,
        name,
        children,
    };
};

export const debug = (codeDebugger: CodeDebugger, statement: Statement, debugData: ParseContext): StatementWithDebug => {
    codeDebugger.injectDebugData(statement as unknown as InternalStatement, debugData);
    const debugStatement = codeDebugger.preserveDebugData(statement, statement as unknown as InternalStatement);
    delete (debugStatement as unknown as InternalStatement)[DEBUG_KEY];

    return debugStatement;
}