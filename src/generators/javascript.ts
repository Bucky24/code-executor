import {
  STRUCTURE_TYPE,
  COMPARISON_OPERATOR,
  MATH_OPERATOR,
  Statement,
  COMPARISON_GROUP_OPERATOR,
  VALUE_TYPE,
} from "../types";
import { Generator, GeneratorContext } from "./generator";

type LocalVar = string | number | Function;

type LocalContext = {
  vars: LocalVar[];
}

const DEFAULT_CONTEXT: LocalContext = {
  vars: [],
};

const Parent = {
  NONE: 'none',
  CLASS: 'class',
} as const

type Parent = (typeof Parent)[keyof typeof Parent];

export class JavascriptGenerator extends Generator {
  static generate(code: Statement | Statement[], globalContext: GeneratorContext) {
    let useCode = code;
    if (!Array.isArray(useCode)) {
      useCode = [useCode];
    }

    const globals = Object.keys(globalContext).map((key) => {
      const value = globalContext[key];

      // trim spaces
      const lines = value.toString().split("\n");
      let spacesCount = 0;
      const lastLine = lines.at(-1);
      if (lastLine) {
        for (const c of lastLine) {
          if (c !== ' ' && c !== "\t") break;
          spacesCount ++;
        }
      }
      for (let i=1;i<lines.length;i++) {
        let line = lines[i].substring(spacesCount);
        // tabs to spaces
        line = line.replaceAll("\t", "  ");
        lines[i] = line;
      }
      
      return `const ${key} = ${lines.join("\n")}`;
    });

    const generatedCode = JavascriptGenerator.processStatements(useCode);

    return (globals.length > 0 ? globals.join('\n') + '\n' : '') + generatedCode;
  }

  static processStatements(code: Statement[], indent: number = 0, context: LocalContext | null = null, parent: Parent = Parent.NONE): string {
    if (!context) context = structuredClone(DEFAULT_CONTEXT);
    const indentString = "\t".repeat(indent);
    return code.map((line) => JavascriptGenerator.processStatement(line, indent, context, parent)).map((statement) => `${indentString}${statement};`).join("\n");
  }

  static processStatement(statement: Statement, indent: number, context: LocalContext, parent: Parent = Parent.NONE): string | number {
    const type = statement.type;
    if (type === STRUCTURE_TYPE.ASSIGNMENT) {
      const left = JavascriptGenerator.processStatement(statement.left, indent, context);
      const right = JavascriptGenerator.processStatement(statement.right, indent, context);
      let showLet = true;
      if (statement.left.type === STRUCTURE_TYPE.VARIABLE) {
        if (context.vars.includes(left)) {
          showLet = false;
        } else {
          context.vars.push(left);
        }
      }
      if (statement.declaration) showLet = true;
      return `${showLet ? 'let ' : ''}${left} = ${right}`;
    } else if (type === STRUCTURE_TYPE.VARIABLE) {
      return statement.name;
    } else if (type === STRUCTURE_TYPE.NUMBER) {
      return statement.value;
    } else if (type === STRUCTURE_TYPE.STRING) {
      return `"${statement.value}\"`;
    } else if (type === STRUCTURE_TYPE.FUNCTION_CALL) {
      const argStrings = statement.arguments.map((statement) => JavascriptGenerator.processStatement(statement, indent, context)).join(",");
      const name = JavascriptGenerator.processStatement(statement.name, 0, context);
      return `${name}(${argStrings})`;
    } else if (type === STRUCTURE_TYPE.COMPARISON) {
      const left = JavascriptGenerator.processStatement(statement.left, indent, context);
      const right = JavascriptGenerator.processStatement(statement.right, indent, context);

      const op = statement.operator;
      let operator;
      switch (op) {
        case COMPARISON_OPERATOR.NOT_EQUAL:
          operator = "!=";
          break;
        case COMPARISON_OPERATOR.EQUAL:
          operator = "==";
          break;
        case COMPARISON_OPERATOR.GREATER_THAN:
          operator = ">";
          break;
        case COMPARISON_OPERATOR.GREATER_THAN_OR_EQUAL:
          operator = ">=";
          break;
        case COMPARISON_OPERATOR.LESS_THAN:
          operator = "<";
          break;
        case COMPARISON_OPERATOR.LESS_THAN_OR_EQUAL:
          operator = "<=";
          break;
        default:
          throw new Error(`Unexpected comparison operator ${op as string}, ${indent}, ${context}`);
      }

      return `${left} ${operator} ${right}`;
    } else if (type === STRUCTURE_TYPE.CONDITIONAL) {
      return `if (${JavascriptGenerator.processStatement(statement.condition, indent, context)}) {\n${JavascriptGenerator.processStatements(statement.children, indent + 1, structuredClone(context))}\n}`;
    } else if (type === STRUCTURE_TYPE.CONDITIONAL_GROUP) {
      let allChildCode = "";
      for (let i=0;i<statement.children.length;i++) {
        const child = statement.children[i];
        const first = i === 0;
        const childCode = JavascriptGenerator.processStatement(child, indent, context);
        if (first) allChildCode += childCode;
        else allChildCode += ` else ${childCode}`;
      }

      if (statement.finally) {
        allChildCode += ` else {\n${JavascriptGenerator.processStatements([statement.finally], indent + 1, context)}\n}`
      }

      return allChildCode;
    } else if (type === STRUCTURE_TYPE.FUNCTION) {
      const prefix = parent === Parent.CLASS ? 'static async ' : 'async function ';
      const paramList = statement.parameters.map((statement) => JavascriptGenerator.processStatement(statement, 0, context)).join(", ");
      const childCode = JavascriptGenerator.processStatements(statement.children, indent + 1, structuredClone(context));
      if (statement.name) {
        return `${prefix}${statement.name}(${paramList}) {\n${childCode}\n}`;
      }
      return `${prefix}(${paramList}) {\n${childCode}\n}`;
    } else if (type === STRUCTURE_TYPE.RETURN) {
      if (statement.children.length === 0) {
        return `return`;
      }
      return `return ${JavascriptGenerator.processStatement(statement.children[0], indent, context)}`
    } else if (type === STRUCTURE_TYPE.BLOCK) {
      return JavascriptGenerator.processStatements(statement.children, indent + 1, structuredClone(context), parent);
    } else if (type === STRUCTURE_TYPE.LOOP) {
      const childContext = structuredClone(context);
      const preCode = statement.pre ? JavascriptGenerator.processStatement(statement.pre, indent, childContext) : '';
      const postCode = statement.post ? JavascriptGenerator.processStatement(statement.post, indent, childContext) : '';
      return `for (${preCode};${JavascriptGenerator.processStatement(statement.condition, indent, childContext)};${postCode}) {\n${JavascriptGenerator.processStatements(statement.children, indent + 1, childContext)}\n}`;
    } else if (type === STRUCTURE_TYPE.MATH) {
      const left = JavascriptGenerator.processStatement(statement.left, indent, context);
      const right = JavascriptGenerator.processStatement(statement.right, indent, context);

      const op = statement.operator;
      let operator;
      switch (op) {
        case MATH_OPERATOR.ADD:
          operator = '+';
          break;
        case MATH_OPERATOR.SUBTRACT:
          operator = "-";
          break;
        case MATH_OPERATOR.DIVIDE:
          operator = "/";
          break;
        case MATH_OPERATOR.MULTIPLY:
          operator = "*";
          break;
        case MATH_OPERATOR.MODULO:
          operator = "%";
          break;
        default:
          throw new Error(`Unknown math operator ${op as string}`);
      }
      
      return `${left} ${operator} ${right}`;
    } else if (type === STRUCTURE_TYPE.OBJECT) {
      const childLines = [];
      const indentString = "\t".repeat(indent);
      for (const key in statement.properties) {
        const value = statement.properties[key];
        childLines.push(`${indentString}\t${key}: ${JavascriptGenerator.processStatement(value, indent+1, context)},`);
      }
      
      return `{\n${childLines.join('\n')}\n${indentString}}`;
    } else if (type === STRUCTURE_TYPE.PATH) {
      const left = JavascriptGenerator.processStatement(statement.left, indent, context);

      return `${left}.${statement.path.join(".")}`;
    } else if (type === STRUCTURE_TYPE.CLASS) {
      return `class ${statement.name} {\n${JavascriptGenerator.processStatements(statement.children, indent+1, context, Parent.CLASS)}\n}`;
    } else if (type === STRUCTURE_TYPE.COMMENT) {
      return `// ${statement.comment}`;
    } else if (type === STRUCTURE_TYPE.RAW) {
      return statement.code;
    } else if (type === STRUCTURE_TYPE.LIST) {
      return `[${statement.children.map(item => JavascriptGenerator.processStatement(item, indent + 1, context)).join(", ")}]`;
    } else if (type === STRUCTURE_TYPE.LIST_ACCESS) {
      return `${JavascriptGenerator.processStatement(statement.left, indent, context)}[${JavascriptGenerator.processStatement(statement.index, 0, context)}]`;
    } else if (type === STRUCTURE_TYPE.COMPARISON_GROUP) {
      const left = JavascriptGenerator.processStatement(statement.left, 0, context);
      const right = JavascriptGenerator.processStatement(statement.right, 0, context);

      const op = statement.operator;
      let operator;
      switch (op) {
        case COMPARISON_GROUP_OPERATOR.AND:
          operator = '&&';
          break;
        case COMPARISON_GROUP_OPERATOR.OR:
          operator = "||";
          break;
        default:
          throw new Error(`Unknown math operator ${op as string}`);
      }

      return `(${left}) ${operator} (${right})`;
    } else if (type === STRUCTURE_TYPE.NEGATE) {
      return `!(${JavascriptGenerator.processStatement(statement.child, 0, context)})`;
    } else if (type === STRUCTURE_TYPE.FOR_OF) {
      const input = JavascriptGenerator.processStatement(statement.input, 0, context);
      if (statement.variable.type !== STRUCTURE_TYPE.VARIABLE) {
        throw new Error(`Variable for FOR_OF should be a variable, got ${statement.variable.type}`);
      }
      const varName = JavascriptGenerator.processStatement(statement.variable, 0, context);

      return `for (let ${varName} of ${input}) {\n${JavascriptGenerator.processStatements(statement.children, indent + 1, context)}\n}`;
    } else {
      console.log(statement);
      throw new Error(`Unexpected structure type ${type as string}`);
    }
  }

  static getFile(file: string) {
    return `${file}.js`;
  }
}