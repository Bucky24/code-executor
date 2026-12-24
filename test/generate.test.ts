import { MATH_OPERATOR } from "../src";
import { overrideLang, generate } from "../src/generate";
import { Generator, GeneratorContext } from "../src/generators/generator";
import { math, number, assign } from "../src/helpers";
import { vol } from "memfs";
import { vi } from 'vitest';
import { Statement } from "../src/types";

vi.mock("fs", async () => {
  const memfs = await vi.importActual<typeof import('memfs')>('memfs');
  return {
    default: memfs.fs,
    ...memfs.fs,
  }
});

class MockGenerator extends Generator {
  static generate(code: Statement[], globalContext: GeneratorContext) {
    return `stub code ${globalContext.foo ?? ''}`;
  }

  static getFile(file: string) {
    return `${file}.stub`;
  }
}

describe('generate', () => {
  beforeAll(() => {
    overrideLang('STUB', MockGenerator);
  });

  beforeEach(() => {
    vol.reset();
  });

  it('should throw on invalid lang', async () => {
    await expect(async () => {
      await generate('badlang', [], {}, 'out');
    }).rejects.toThrow('Unknown generator language badlang');
  });

  it('should properly write code', async () => {
    const code = [
        assign('myvar', math(number(1), number(2), MATH_OPERATOR.SUBTRACT)),
    ];
    await generate('STUB', code, {}, 'path');

    expect(vol.existsSync("path/main.stub"));
    const content = vol.readFileSync("path/main.stub", "utf-8");

    expect(content).toBe("stub code ");
  });

  it('should pass global context', async () => {
    const code = [
        assign('myvar', math(number(1), number(2), MATH_OPERATOR.SUBTRACT)),
    ];
    await generate('STUB', code, { foo: 'bar' }, 'path');

    expect(vol.existsSync("path/main.stub"));
    const content = vol.readFileSync("path/main.stub", "utf-8");

    expect(content).toBe("stub code bar");
  });
});