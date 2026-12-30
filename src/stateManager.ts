import { Tokenize } from "./tokenizer";
import { Lang } from "./generate";
import { ParseContext, Statement } from "./types";
import { CodeDebugger } from "./debuggers/debugger";

export type StateData = { [state: string]: typeof StateHandler };
export type Generators = { [state: string]: Function };

export type InternalStatement = {
    state: string;
    children?: InternalStatement[];
} & Record<string, unknown>;

export type ManagerContext = {
    state: string,
    data: Record<string, unknown>;
    children?: InternalStatement[];
}

export type LanguageData = {
    states: StateData;
    generators: Generators;
    initialState: string;
    splitTokens: string[];
}

export abstract class StateHandler {}

export class StateManager {
    private languages: Record<Lang, LanguageData>;
    private internalStatements: InternalStatement[];
    private statements: Statement[];
    private stack: ManagerContext[];
    private rewindFlag: boolean;
    private childKey: string | null;
    private currentLanguage: string | null;
    private scheduledPop: { rewind: boolean } | boolean;
    private context: ManagerContext | undefined;
    private parseContext: ParseContext | undefined;
    private debugger: CodeDebugger | undefined;

    constructor() {
        this.languages = {};
        this.internalStatements = [];
        this.statements = [];
        this.stack = [];
        this.rewindFlag = false;
        this.childKey = null;
        this.currentLanguage = null;
        this.scheduledPop = false;
        this.context = { state: 'invalid', data: {} };
        this.parseContext = undefined;

        this.processInternalStatement = this.processInternalStatement.bind(this);
    }

    setDebugger(codeDebugger: CodeDebugger | undefined) {
        this.debugger = codeDebugger;
    }

    registerLanguage(language: Lang, states: StateData, generators: Generators, initialState: string, splitTokens: string[]) {
        this.languages[language] = {
            states,
            generators,
            initialState,
            splitTokens,
        };
    }

    getCurrentLanguage(): LanguageData | null {
        if (!this.currentLanguage) return null;
        return this.languages[this.currentLanguage];
    }

    setCurrentLanguage(language: string) {
        this.currentLanguage = language;
    }

    newContext() {
        const language = this.getCurrentLanguage();
        if (!language) throw new Error(`Language is not set`);
        this.context = {
            state: language.initialState,
            data: {},
        };
    }

    pop(rewind = false) {
        this.scheduledPop = {
            rewind,
        };
    }

    doPop() {
        if (!this.context) {
            throw new Error(`Attempted to pop with no context`);
        }
        if (!this.scheduledPop) return;
        let rewind = false;
        if (typeof this.scheduledPop === "object") {
            rewind = this.scheduledPop.rewind;
        }
        this.scheduledPop = false;
        const language = this.getCurrentLanguage();
        if (!language) {
            throw new Error(`No language set`);
        }
        const contextAsStatement: InternalStatement = {
            state: this.context.state,
            ...this.context.data,
            children: this.context.children,
            data: {},
        };

        if (this.debugger && this.parseContext) {
            this.debugger.injectDebugData(contextAsStatement, this.parseContext);
            this.parseContext = {
                ...this.parseContext,
                code: '',
                currentToken: '',
                startLineNum: this.parseContext.endLineNum,
                endLineNum: this.parseContext.endLineNum,
            }
        }
        if (this.stack.length === 0) {
            if (this.context.state !== language.initialState) {
                this.internalStatements.push(contextAsStatement);
            }
            this.newContext();
        } else {
            // not possible to be undefined since stack has at least one item
            this.context = this.stack.pop() as ManagerContext;
            if (this.childKey) {
                this.context.data[this.childKey] = [
                    ...(this.context.data[this.childKey] as unknown[] || []),
                    contextAsStatement,
                ]
            } else {
                this.context.children = [
                    ...this.context.children || [],
                    contextAsStatement,
                ];
            }
            this.childKey = null;
        }

        if (rewind) {
            this.rewindFlag = true;
        }
    }

    popAll() {
        while (this.stack.length > 0) {
            this.scheduledPop = true;
            this.doPop();
        }
        // pop anything left over that's not in the stack
        this.scheduledPop = true;
        this.doPop();
    }

    push(rewind = false, childKey = null) {
        if (!this.context) {
            throw new Error(`No context for push`);
        }
        this.stack.push(this.context);
        this.newContext();
        this.childKey = childKey;

        if (rewind) {
            this.rewindFlag = true;
        }
    }

    setState(state: string, data: Record<string, unknown>) {
        if (!this.context) {
            throw new Error(`No context for setState`);
        }
        this.context.state = state;
        this.setData(data);
    }

    setData(data: Record<string, unknown> = {}) {
        if (!this.context) {
            throw new Error(`No context for setData`);
        }
        const newData = {...this.context.data};
        const set = (obj: Record<string, unknown>, key: string, val: unknown) => {
            if (obj[key] && Array.isArray(obj[key]) && Array.isArray(val)) {
                obj[key] = [...obj[key], ...val];
            } else {
                obj[key] = val;
            }
        }
        for (const key in data) {
            const val = data[key];
            if (key.includes(".")) {
                const path = key.split(".");
                if (path.length === 0) {
                    throw new Error(`setData on empty path`);
                }
                let cur: Record<string, unknown> = newData;
                for (let i=0;i<path.length-1;i++) {
                    const elem = path[i];
                    if (!cur[elem]) {
                        throw new Error(`setData: error when processing data path ${key} at elem ${elem}: does not exist`);
                    }
                    cur = cur[elem] as Record<string, unknown>;
                }
                // we can assume the path since we know there is at least 1 item
                set(cur, path.at(-1) as string, val);
            } else {
                set(newData, key, val);
            }
        }

        this.context.data = newData;
    }

    getContext() {
        if (!this.context) {
            throw new Error(`No context for getContext`);
        }
        return {
            state: this.context.state,
            ...this.context.data,
            children: this.context.children,
        };
    }

    getStatements() {
        return this.statements;
    }

    getInternalStatements() {
        return this.internalStatements;
    }

    getClassMethod(state: string, method: string): Function {
        const language = this.getCurrentLanguage();
        if (!language) throw new Error(`No language for getClassMethod`);
        const stateData = language.states[state];
        if (!stateData) {
            throw new Error(`Don't know how to handle state ${state}/${this.currentLanguage}`);
        }
        if (typeof stateData === 'function' && /^class\s/.test(Function.prototype.toString.call(stateData))) {
            const statics = stateData as unknown as Record<string, Function>;
            if (!statics[method]) {
                throw new Error(`State ${state}/${this.currentLanguage} does not expose static method "${method}"`);
            }
            return statics[method];
        }

        throw new Error(`State ${state}/${this.currentLanguage} does not map to a class`);
    }

    processToken(token: string, debug?: number) {
        if (!this.context) {
            throw new Error(`No context for getCoprocessTokenntext`);
        }
        if (!this.parseContext) {
            this.parseContext = {
                line: token,
                code: token,
                currentToken: token,
                startLineNum: 0,
                endLineNum: 0,
                lineCharNum: 0,
                file: '',
            };
        } else {
            this.parseContext.lineCharNum += this.parseContext.currentToken.length;
            this.parseContext.currentToken = token;
            this.parseContext.line += token;
        }
        if (token === "\n") {
            this.parseContext.endLineNum ++;
            this.parseContext.lineCharNum = 0;
            this.parseContext.line = "";
        }
        const func = this.getClassMethod(this.context.state, 'processToken');
        if (debug) {
            const context = this.getContext();
            if (debug === 1) {
                delete context.children;
            }
            console.log(`Processing token ${token} with context ${JSON.stringify(context, null, 4)}`);
        }
        const result = func(token, this.getContext(), this) as boolean;

        if (!result) {
            throw new Error(`Unxpected token "${token}" at state ${this.context.state}/${this.currentLanguage}`);
        }

        // handle any pop operation that might have happened
        this.doPop();

        if (this.rewindFlag) {
            // replay this token
            this.rewindFlag = false;
            this.processToken(token, debug);
        }
    }

    async processInternalStatement(statement: InternalStatement): Promise<Statement> {
        const func = this.getClassMethod(statement.state, 'processInternal');
        const result = await func(statement, this) as Statement;

        if (this.debugger) {
            return this.debugger.preserveDebugData(result, statement);
        }

        return result;
    }

    processCodeWithoutTranslate(code: string, debug: number = 0) {
        const language = this.getCurrentLanguage();
        if (!language) throw new Error('No language given');
        const tokens = Tokenize(code, language.splitTokens);
        this.newContext();
        this.internalStatements = [];

        for (const token of tokens) {
            this.processToken(token, debug);
        }

        this.popAll();
    }

    async processCode(code: string, debug: number = 0) {
        this.processCodeWithoutTranslate(code, debug);

        // now go through statements and convert them 
        for (const statement of this.getInternalStatements()) {
            this.statements.push(await this.processInternalStatement(statement));
        }
    }

    generateStatement(statement: Statement) {
        const language = this.getCurrentLanguage();
        if (!language) throw new Error(`'Language not set`);
        const generator = language.generators[statement.type];
        if (!generator) {
            throw new Error(`Don't know how to generate type ${statement.type}/${this.currentLanguage}`);
        }

        const textOutput = generator(statement, this);

        return textOutput;
    }

    generateInternalStatement(statement: InternalStatement): string {
        const func = this.getClassMethod(statement.state, 'generateInternal');
        const result = func(statement, this);

        return result;
    }

    generate() {
        const statements = this.getStatements();
        const internal = [];
        for (const statement of statements) {
            internal.push(this.generateStatement(statement));
        }

        // now we have our statements in internal statement mode, convert to text
        const output = [];
        for (const statement of internal) {
            output.push(this.generateInternalStatement(statement));
        }

        return output;
    }
}

module.exports = {
    StateManager,
};