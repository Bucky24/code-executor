import { JavascriptGenerator } from "./generators/javascript";
import fs from "fs";
import path from "path";
import { validate } from "./validator";
import { Generator, GeneratorContext } from "./generators/generator";
import { Statement } from "./types";

export const LANG = {
  JAVASCRIPT: 'lang/javascript',
};

export type Lang = (typeof LANG)[keyof typeof LANG];

const overrides: { [key: Lang]: typeof Generator } = {};

function getGenerator(lang: Lang) {
  if (overrides[lang]) {
    return overrides[lang];
  }

  switch (lang) {
    case LANG.JAVASCRIPT:
      return JavascriptGenerator;
    default:
      throw new Error(`Unknown generator language ${lang}`);
  }
}

export async function generate(lang: Lang, tree: Statement[] | Statement, globalContext: GeneratorContext, outputDir: string) {
  const generator = getGenerator(lang);

  // validate the tree
  validate(tree);

  // ensure the directory exists and is clean
  if (fs.existsSync(outputDir)) {
    fs.rmSync(outputDir, { recursive: true });
  }
  fs.mkdirSync(outputDir, { recursive: true });

  const outputCode = await generator.generate(tree, globalContext);

  fs.writeFileSync(path.join(outputDir, generator.getFile("main")), outputCode);
}

export function overrideLang(lang: Lang, cls: typeof Generator) {
  overrides[lang] = cls;
}