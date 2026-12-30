import { InternalStatement } from "../stateManager";
import { Context, DebugData, ParseContext, Statement, StatementWithDebug } from "../types";

export const DEBUG_KEY = "__DEBUG";

type CallbackFn = (statement: Statement, debug: DebugData, context: Context) => Promise<void>;

export class CodeDebugger {
  private callbackFn: CallbackFn;

  constructor(callback: CallbackFn) {
    this.callbackFn = callback;
  }

  injectDebugData(internalStatement: InternalStatement, context: ParseContext) {
    if (DEBUG_KEY in internalStatement) {
      throw new Error(`Debugger: Debug key of ${DEBUG_KEY} already exists on internal statement`);
    }

    internalStatement[DEBUG_KEY] = {...context} as DebugData;
  }

  preserveDebugData(statement: Statement, internalStatement: InternalStatement): StatementWithDebug {
    return {
      ...statement,
      __debug: (internalStatement[DEBUG_KEY] || {}) as DebugData,
    };
  }

  async debugStatement(statement: Statement, context: Context) {
    if ("__debug" in statement) {
      await this.callbackFn(statement, (statement as StatementWithDebug).__debug, context);
    } else {
      throw new Error(`Statement was not instrumented with debug data`);
    }
  }
}