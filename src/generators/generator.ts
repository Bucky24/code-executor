import { Statement } from "../types";

export type GeneratorContext  = Record<string, Function | string>;

export class Generator {
  static generate(code: Statement | Statement[], globalContext: GeneratorContext): string {
    throw new Error(`Child of Generator must implement generate`);
  }

  static getFile(file: string): string {
    throw new Error(`Child of Generator must implement getFile`);
  }
}