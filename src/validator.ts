import {
    STRUCTURE_TYPE,
    COMPARISON_OPERATOR,
    MATH_OPERATOR,
    Statement,
    COMPARISON_GROUP_OPERATOR,
} from "./types";

function checkForKeys(structure: object, keys: string[]) {
    const errors = [];
    for (const key of keys) {
        if ((structure as Record<string, unknown>)[key] === undefined) {
            errors.push(key);
        }
    }

    if (errors.length > 0) {
        throw new Error("Missing the following properties: " + errors.join(", "));
    }
}

export function validate(structure: Statement[] | Statement, path = ['top']) {
    try {
        if (Array.isArray(structure)) {
            for (let i=0;i<structure.length;i++) {
                validate(structure[i], [...path, `${structure[i].type}(${i})`]);
            }
            return;
        }
        const type = structure.type;
        if (type === STRUCTURE_TYPE.ASSIGNMENT) {
            checkForKeys(structure, ['left', 'right']);
            validate(structure.left, [...path, 'left']);
            validate(structure.right, [...path, 'right']);
        } else if (type === STRUCTURE_TYPE.VARIABLE) {
            checkForKeys(structure, ['name']);
        } else if (type === STRUCTURE_TYPE.NUMBER) {
            checkForKeys(structure, ['value']);
        } else if (type === STRUCTURE_TYPE.STRING) {
            checkForKeys(structure, ['value']);
        } else if (type === STRUCTURE_TYPE.FUNCTION_CALL) {
            checkForKeys(structure, ['name', 'arguments']);
            validate(structure.arguments, [...path, 'arguments']);
            validate(structure.name, [...path, 'name']);
        } else if (type === STRUCTURE_TYPE.COMPARISON) {
            checkForKeys(structure, ['left', 'right', 'operator']);
            validate(structure.left, [...path, 'left']);
            validate(structure.right, [...path, 'right']);
            if (!Object.values(COMPARISON_OPERATOR).includes(structure.operator)) {
                throw new Error(`Invalid operator: ${structure.operator}`);
            }
        } else if (type === STRUCTURE_TYPE.CONDITIONAL) {
            checkForKeys(structure, ['condition', 'children']);
            validate(structure.condition, [...path, 'condition']);
            validate(structure.children, [...path, 'children']);
        } else if (type === STRUCTURE_TYPE.CONDITIONAL_GROUP) {
            checkForKeys(structure, ['children']);
            validate(structure.children, [...path, 'children']);
            if (structure.finally) {
                validate(structure.finally, [...path, 'finally']);
            }
        } else if (type === STRUCTURE_TYPE.FUNCTION) {
            checkForKeys(structure, ['parameters', 'children']);
            validate(structure.parameters, [...path, 'parameters']);
            validate(structure.children, [...path, 'children']);
        } else if (type === STRUCTURE_TYPE.BLOCK) {
            checkForKeys(structure, ['children']);
            validate(structure.children, [...path, 'children']);
        } else if (type === STRUCTURE_TYPE.LOOP) {
            checkForKeys(structure, ['condition', 'children']);
            validate(structure.condition, [...path, 'condition']);
            validate(structure.children, [...path, 'children']);
            if (structure.pre) {
                validate(structure.pre, [...path, 'pre']);
            }
            if (structure.post) {
                validate(structure.post, [...path, 'post']);
            }
        } else if (type === STRUCTURE_TYPE.MATH) {
            checkForKeys(structure, ['left', 'right', 'operator']);
            validate(structure.left, [...path, 'left']);
            validate(structure.right, [...path, 'right']);
            if (!Object.values(MATH_OPERATOR).includes(structure.operator)) {
                throw new Error(`Invalid operator: ${structure.operator}`);
            }
        } else if (type === STRUCTURE_TYPE.OBJECT) {
            checkForKeys(structure, ['properties']);
            for (const property in structure.properties) {
                validate(structure.properties[property], [...path, 'properties', property]);
            }
        } else if (type === STRUCTURE_TYPE.PATH) {
            checkForKeys(structure, ['path', 'left']);
            validate(structure.left, [...path, 'left']);
        } else if (type === STRUCTURE_TYPE.RETURN) {
            checkForKeys(structure, ['children']);
            validate(structure.children, [...path, 'children']);
        } else if (type === STRUCTURE_TYPE.CLASS) {
            checkForKeys(structure, ['name', 'children']);
            validate(structure.children, [...path, 'children']);
        } else if (type === STRUCTURE_TYPE.COMMENT) {
            checkForKeys(structure, ['comment']);
        } else if (type === STRUCTURE_TYPE.RAW) {
            checkForKeys(structure, ['code']);
        } else if (type === STRUCTURE_TYPE.LIST) {
            checkForKeys(structure, ['children']);
            validate(structure.children, [...path, 'children']);
        } else if (type === STRUCTURE_TYPE.LIST_ACCESS) {
            checkForKeys(structure, ['index', 'left']);
            validate(structure.index, [...path, 'index']);
            validate(structure.left, [...path, 'left']);
        } else if (type === STRUCTURE_TYPE.COMPARISON_GROUP) {
            checkForKeys(structure, ['left', 'right', 'operator']);
            validate(structure.left, [...path, 'left']);
            validate(structure.right, [...path, 'right']);
            if (!Object.values(COMPARISON_GROUP_OPERATOR).includes(structure.operator)) {
                throw new Error(`Invalid operator: ${structure.operator}`);
            }
        } else if (type === STRUCTURE_TYPE.NEGATE) {
            checkForKeys(structure, ['child']);
            validate(structure.child, [...path, 'child']);
        } else if (type === STRUCTURE_TYPE.FOR_OF) {
            checkForKeys(structure, ['input', 'variable', 'children']);
            validate(structure.input, [...path, 'input']);
            validate(structure.variable, [...path, 'variable']);
            validate(structure.children, [...path, 'children']);
        } else {
            throw new Error(`Unknown structure type: ${type as string}`);
        }
    } catch (error: unknown) {
        if (error instanceof Error) {
            if (error.message.startsWith("top")) {
                // pass it along
                throw error;
            }
            throw new Error(`${path.join('.')}: ${error.message}`);
        }
        throw error;
    }
}
