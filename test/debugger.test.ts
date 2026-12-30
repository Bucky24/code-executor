import { CodeDebugger, DEBUG_KEY } from "../src/debuggers/debugger";
import { Executor } from "../src/executor";
import {
  number,
  variable,
  assign,
  debug,
 } from "../src/helpers";
import { InternalStatement } from "../src/stateManager";
import {
  STRUCTURE_TYPE,
  ParseContext,
  DebugData,
} from "../src/types";

describe('Debugger', () => {
  describe('injectDebugData', () => {
    it('should throw if the debug key already exists', async () => {
      const statement = assign('foo', number(5)) as unknown as InternalStatement;
      statement[DEBUG_KEY] = {};
      const codeDebugger = new CodeDebugger(async () => {});

      expect(() => codeDebugger.injectDebugData(statement, {} as unknown as ParseContext)).toThrow("Debugger: Debug key of __DEBUG already exists on internal statement");
    });

    it('should inject the data as expected', async () => {
      const statement = assign('foo', number(5)) as unknown as InternalStatement;
      const codeDebugger = new CodeDebugger(async () => {});

      codeDebugger.injectDebugData(statement, {
        line: 'code1',
        file: 'file',
        startLineNum: 123,
        endLineNum: 234,
        lineCharNum: 345,
        code: 'code2',
        currentToken: 'token',
      });

      const debug = statement[DEBUG_KEY] as DebugData;
      expect(debug).toBeTruthy();
      assert(debug !== undefined && debug !== null);
      expect(debug.line).toBe('code1');
      expect(debug.file).toBe('file');
      expect(debug.startLineNum).toBe(123);
      expect(debug.endLineNum).toBe(234);
      expect(debug.lineCharNum).toBe(345);
      expect(debug.code).toBe('code2');
      expect(debug.currentToken).toBe('token');
    });
  });

  describe('preserveDebugData', () => {
    it('should include debug data on appropriate key', async () => {
      const internalStatement = assign('foo', number(5)) as unknown as InternalStatement;
      const statement = assign('foo', number(5));
      const codeDebugger = new CodeDebugger(async () => {});
      codeDebugger.injectDebugData(internalStatement, {
        line: 'code1',
        file: 'file',
        startLineNum: 123,
        endLineNum: 234,
        lineCharNum: 345,
        code: 'code2',
        currentToken: 'token',
      });

      const statement2 = codeDebugger.preserveDebugData(statement, internalStatement);

      expect(statement2.__debug).toBeTruthy();
      expect(statement2.__debug.line).toBe("code1");
    });

    it('should not include debug data that does not exist', async () => {
      const internalStatement = assign('foo', number(5)) as unknown as InternalStatement;
      const statement = assign('foo', number(5));
      const codeDebugger = new CodeDebugger(async () => {});

      const statement2 = codeDebugger.preserveDebugData(statement, internalStatement);

      // the debug object will exist but not the actual data
      expect(statement2.__debug).toBeTruthy();
      expect(statement2.__debug.line).toBeFalsy();
    });
  });

  describe('debugStatement', () => {
    it('should throw if statement has no debug data', async () => {
      const statement = assign('foo', number(5));
      const codeDebugger = new CodeDebugger(async () => {});
      const executor = new Executor(statement);
      executor.setDebugger(codeDebugger);

      await expect(executor.execute()).rejects.toThrow('Statement was not instrumented with debug data');
    });

    it('should call the callback function before the node is executed', async () => {
      const parseData: ParseContext = {
        line: 'code1',
        file: 'file',
        startLineNum: 123,
        endLineNum: 234,
        lineCharNum: 345,
        code: 'code2',
        currentToken: 'token',
      };
      const callback = vitest.fn();
      const codeDebugger = new CodeDebugger(callback);
      const statement = debug(codeDebugger, {
        type: STRUCTURE_TYPE.ASSIGNMENT,
        left: debug(codeDebugger, variable('foo'), parseData),
        right: debug(codeDebugger, number(5), parseData)
      }, parseData);
      const executor = new Executor(statement);
      executor.setDebugger(codeDebugger);

      await executor.execute();

      expect(callback).toHaveBeenCalledTimes(3);
      let call = callback.mock.calls[0];
      expect(call[0].type).toBe(STRUCTURE_TYPE.ASSIGNMENT);
      expect(call[1]).toStrictEqual(parseData);
      call = callback.mock.calls[1];
      expect(call[0].type).toBe(STRUCTURE_TYPE.NUMBER);
      expect(call[1]).toStrictEqual(parseData);
      call = callback.mock.calls[2];
      expect(call[0].type).toBe(STRUCTURE_TYPE.VARIABLE);
      expect(call[1]).toStrictEqual(parseData);
    });
  });
});