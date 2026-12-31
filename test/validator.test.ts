import { assign, number, variable } from "../src/helpers";
import {
    STRUCTURE_TYPE,
    COMPARISON_OPERATOR,
    MATH_OPERATOR,
    Statement,
    COMPARISON_GROUP_OPERATOR,
} from "../src/types";
import { validate } from "../src/validator";

describe('validator', () => {
    describe('validate', () => {
        it('should validate numbers', () => {
            expect(() => validate(number(1))).not.toThrow();

            expect(() => validate({ type: STRUCTURE_TYPE.NUMBER } as unknown as Statement)).toThrow("top: Missing the following properties: value");
        });

        it('should validate variables', () => {
            expect(() => validate({ type: STRUCTURE_TYPE.VARIABLE, name: 'foo' })).not.toThrow();

            expect(() => validate({ type: STRUCTURE_TYPE.VARIABLE } as unknown as Statement)).toThrow("top: Missing the following properties: name");
        });

        it('should validate assignments', () => {
            expect(() => validate({ type: STRUCTURE_TYPE.ASSIGNMENT, left: { type: STRUCTURE_TYPE.VARIABLE, name: 'foo' }, right: number(1) })).not.toThrow();
            
            expect(() => validate({ type: STRUCTURE_TYPE.ASSIGNMENT } as unknown as Statement)).toThrow("top: Missing the following properties: left, right");
            
            expect(() => validate({ type: STRUCTURE_TYPE.ASSIGNMENT, left: { type: STRUCTURE_TYPE.VARIABLE  }, right: number(1) } as unknown as Statement)).toThrow("top.left: Missing the following properties: name");

            expect(() => validate({ type: STRUCTURE_TYPE.ASSIGNMENT, left: { type: STRUCTURE_TYPE.VARIABLE, name: 'foo'  }, right: { type: STRUCTURE_TYPE.NUMBER } } as unknown as Statement)).toThrow("top.right: Missing the following properties: value");
        });

        it('should validate strings', () => {
            expect(() => validate({ type: STRUCTURE_TYPE.STRING, value: "hello" })).not.toThrow();

            expect(() => validate({ type: STRUCTURE_TYPE.STRING } as unknown as Statement)).toThrow("top: Missing the following properties: value");
        });

        it('should validate function calls', () => {
            expect(() => validate({ type: STRUCTURE_TYPE.FUNCTION_CALL, name: { type: STRUCTURE_TYPE.VARIABLE, name: 'foo' }, arguments: [{ type: STRUCTURE_TYPE.NUMBER, value: 1 }] })).not.toThrow();

            expect(() => validate({ type: STRUCTURE_TYPE.FUNCTION_CALL, name: { type: STRUCTURE_TYPE.VARIABLE, name: 'foo' } } as unknown as Statement)).toThrow("top: Missing the following properties: arguments");

            expect(() => validate({ type: STRUCTURE_TYPE.FUNCTION_CALL } as unknown as Statement)).toThrow("top: Missing the following properties: name, arguments");

            expect(() => validate({ type: STRUCTURE_TYPE.FUNCTION_CALL, name: { type: STRUCTURE_TYPE.VARIABLE}, arguments: [{ type: STRUCTURE_TYPE.NUMBER, value: 1 }] } as unknown as Statement)).toThrow("top.name: Missing the following properties: name");
        });

        it('should validate comparisons', () => {
            expect(() => validate({ type: STRUCTURE_TYPE.COMPARISON, left: number(1), right: number(2), operator: COMPARISON_OPERATOR.EQUAL })).not.toThrow();

            expect(() => validate({ type: STRUCTURE_TYPE.COMPARISON } as unknown as Statement)).toThrow("top: Missing the following properties: left, right, operator");
            
            expect(() => validate({ type: STRUCTURE_TYPE.COMPARISON, left: number(1), right: number(2), operator: 'foo' } as unknown as Statement)).toThrow("Invalid operator: foo");
        });

        it('should validate conditionals', () => {
            expect(() => validate({ type: STRUCTURE_TYPE.CONDITIONAL, condition: { type: STRUCTURE_TYPE.COMPARISON, left: number(1), right: number(2), operator: COMPARISON_OPERATOR.EQUAL }, children: [number(1)] })).not.toThrow();

            expect(() => validate({ type: STRUCTURE_TYPE.CONDITIONAL } as unknown as Statement)).toThrow("top: Missing the following properties: condition, children");
        });

        it('should validate conditional groups', () => {
            expect(() => validate({ type: STRUCTURE_TYPE.CONDITIONAL_GROUP, children: [{ type: STRUCTURE_TYPE.CONDITIONAL, condition: { type: STRUCTURE_TYPE.COMPARISON, left: number(1), right: number(2), operator: COMPARISON_OPERATOR.EQUAL }, children: [number(1)] }] })).not.toThrow();

            expect(() => validate({ type: STRUCTURE_TYPE.CONDITIONAL_GROUP } as unknown as Statement)).toThrow("top: Missing the following properties: children");

            expect(() => validate({ type: STRUCTURE_TYPE.CONDITIONAL_GROUP, children: [{ type: STRUCTURE_TYPE.CONDITIONAL, operator: COMPARISON_OPERATOR.EQUAL, children: [number(1)] } as unknown as Statement] })).toThrow("top.children.conditional(0): Missing the following properties: condition");

            expect(() => validate({ type: STRUCTURE_TYPE.CONDITIONAL_GROUP, children: [{ type: STRUCTURE_TYPE.CONDITIONAL, condition: { type: STRUCTURE_TYPE.COMPARISON, left: number(1), right: number(2), operator: COMPARISON_OPERATOR.EQUAL }, children: [number(1)] }], finally: { type: STRUCTURE_TYPE.NUMBER} } as unknown as Statement)).toThrow("top.finally: Missing the following properties: value");
        });

        it('should validate functions', () => {
            expect(() => validate({ type: STRUCTURE_TYPE.FUNCTION, name: 'foo', parameters: [], children: [] })).not.toThrow();
            expect(() => validate({ type: STRUCTURE_TYPE.FUNCTION, parameters: [], children: [] })).not.toThrow();

            expect(() => validate({ type: STRUCTURE_TYPE.FUNCTION } as unknown as Statement)).toThrow("top: Missing the following properties: parameters, children");

            expect(() => validate({ type: STRUCTURE_TYPE.FUNCTION, name: 'foo', parameters: [{ type: STRUCTURE_TYPE.VARIABLE}], children: [] } as unknown as Statement)).toThrow("top.parameters.variable(0): Missing the following properties: name");
            
            expect(() => validate({ type: STRUCTURE_TYPE.FUNCTION, name: 'foo', parameters: [variable('foo')], children: [{ type: STRUCTURE_TYPE.VARIABLE }] } as unknown as Statement)).toThrow("top.children.variable(0): Missing the following properties: name");
        });

        it('should validate blocks', () => {
            expect(() => validate({ type: STRUCTURE_TYPE.BLOCK, children: [] })).not.toThrow();

            expect(() => validate({ type: STRUCTURE_TYPE.BLOCK } as unknown as Statement)).toThrow("top: Missing the following properties: children");

            expect(() => validate({ type: STRUCTURE_TYPE.BLOCK, children: [{ type: STRUCTURE_TYPE.VARIABLE }] } as unknown as Statement)).toThrow("top.children.variable(0): Missing the following properties: name");
        });

        it('should validate loops', () => {
            expect(() => validate({ type: STRUCTURE_TYPE.LOOP, condition: { type: STRUCTURE_TYPE.COMPARISON, left: number(1), right: number(2), operator: COMPARISON_OPERATOR.EQUAL }, children: [] })).not.toThrow();

            expect(() => validate({ type: STRUCTURE_TYPE.LOOP } as unknown as Statement)).toThrow("top: Missing the following properties: condition, children");

            expect(() => validate({ type: STRUCTURE_TYPE.LOOP, condition: { type: STRUCTURE_TYPE.COMPARISON, left: number(1), right: number(2), operator: COMPARISON_OPERATOR.EQUAL }, children: [{ type: STRUCTURE_TYPE.VARIABLE }] } as unknown as Statement)).toThrow("top.children.variable(0): Missing the following properties: name");

            expect(() => validate({ type: STRUCTURE_TYPE.LOOP, condition: { type: STRUCTURE_TYPE.COMPARISON, left: number(1), operator: COMPARISON_OPERATOR.EQUAL }, children: [assign('foo', number(1))] } as unknown as Statement)).toThrow("top.condition: Missing the following properties: right");

            expect(() => validate({ type: STRUCTURE_TYPE.LOOP, condition: { type: STRUCTURE_TYPE.COMPARISON, left: number(1), right: number(2), operator: COMPARISON_OPERATOR.EQUAL }, children: [], pre: { type: STRUCTURE_TYPE.ASSIGNMENT, left: variable('foo') } } as unknown as Statement)).toThrow("top.pre: Missing the following properties: right");

            expect(() => validate({ type: STRUCTURE_TYPE.LOOP, condition: { type: STRUCTURE_TYPE.COMPARISON, left: number(1), right: number(2), operator: COMPARISON_OPERATOR.EQUAL }, children: [], post: { type: STRUCTURE_TYPE.ASSIGNMENT, left: variable('foo') } } as unknown as Statement)).toThrow("top.post: Missing the following properties: right");
        });

        it('should validate math', () => {
            expect(() => validate({ type: STRUCTURE_TYPE.MATH, left: number(1), right: number(2), operator: MATH_OPERATOR.ADD })).not.toThrow();

            expect(() => validate({ type: STRUCTURE_TYPE.MATH } as unknown as Statement)).toThrow("top: Missing the following properties: left, right, operator");

            expect(() => validate({ type: STRUCTURE_TYPE.MATH, left: number(1), right: number(2), operator: 'foo' } as unknown as Statement)).toThrow("top: Invalid operator: foo");

            expect(() => validate({ type: STRUCTURE_TYPE.MATH, left: { type: STRUCTURE_TYPE.VARIABLE }, right: number(2), operator: MATH_OPERATOR.ADD } as unknown as Statement)).toThrow("top.left: Missing the following properties: name");

            expect(() => validate({ type: STRUCTURE_TYPE.MATH, left: number(1), right: { type: STRUCTURE_TYPE.VARIABLE }, operator: MATH_OPERATOR.ADD } as unknown as Statement)).toThrow("top.right: Missing the following properties: name");
        });

        it('should validate objects', () => {
            expect(() => validate({ type: STRUCTURE_TYPE.OBJECT, properties: {} })).not.toThrow();

            expect(() => validate({ type: STRUCTURE_TYPE.OBJECT } as unknown as Statement)).toThrow("top: Missing the following properties: properties");

            expect(() => validate({ type: STRUCTURE_TYPE.OBJECT, properties: {
                foo: { type: STRUCTURE_TYPE.NUMBER}
            } } as unknown as Statement)).toThrow("top.properties.foo: Missing the following properties: value");
            
        });

        it('should validate paths', () => {
            expect(() => validate({ type: STRUCTURE_TYPE.PATH, path: ['foo'], left: number(1) })).not.toThrow();

            expect(() => validate({ type: STRUCTURE_TYPE.PATH } as unknown as Statement)).toThrow("top: Missing the following properties: path, left");

            expect(() => validate({ type: STRUCTURE_TYPE.PATH, path: ['foo'], left: { type: STRUCTURE_TYPE.VARIABLE } } as unknown as Statement)).toThrow("top.left: Missing the following properties: name");
        });

        it('should validate return', () => {
            expect(() => validate({ type: STRUCTURE_TYPE.RETURN, children: [] })).not.toThrow();
            
            expect(() => validate({ type: STRUCTURE_TYPE.RETURN } as unknown as Statement)).toThrow("top: Missing the following properties: children");
            
            expect(() => validate({ type: STRUCTURE_TYPE.RETURN, children: [{ type: STRUCTURE_TYPE.VARIABLE }] } as unknown as Statement)).toThrow("top.children.variable(0): Missing the following properties: name");
        });

        it('should validate classes', () => {
            expect(() => validate({ type: STRUCTURE_TYPE.CLASS, name: 'foo', children: [] })).not.toThrow();
            
            expect(() => validate({ type: STRUCTURE_TYPE.CLASS } as unknown as Statement)).toThrow("top: Missing the following properties: name, children");
            
            expect(() => validate({ type: STRUCTURE_TYPE.CLASS, name: 'foo', children: [{ type: STRUCTURE_TYPE.VARIABLE }] } as unknown as Statement)).toThrow("top.children.variable(0): Missing the following properties: name");
        });

        it('should validate comments', () => {
            expect(() => validate({ type: STRUCTURE_TYPE.COMMENT, comment: 'foo' })).not.toThrow();
            
            expect(() => validate({ type: STRUCTURE_TYPE.COMMENT } as unknown as Statement)).toThrow("top: Missing the following properties: comment");
        });

        it('should validate raw', () => {
            expect(() => validate({ type: STRUCTURE_TYPE.RAW, code: 'foo' })).not.toThrow();
            
            expect(() => validate({ type: STRUCTURE_TYPE.RAW } as unknown as Statement)).toThrow("top: Missing the following properties: code");
        });

        it('should validate list', () => {
            expect(() => validate({ type: STRUCTURE_TYPE.LIST, children: [] })).not.toThrow();
            
            expect(() => validate({ type: STRUCTURE_TYPE.LIST } as unknown as Statement)).toThrow("top: Missing the following properties: children");

            expect(() => validate({ type: STRUCTURE_TYPE.LIST, children: [{ type: STRUCTURE_TYPE.VARIABLE }] } as unknown as Statement)).toThrow("top.children.variable(0): Missing the following properties: name");
        });

        it('should validate list access', () => {
            expect(() => validate({ type: STRUCTURE_TYPE.LIST_ACCESS, index: { type: STRUCTURE_TYPE.VARIABLE, name: 'foo' }, left: variable('foo') })).not.toThrow();
            
            expect(() => validate({ type: STRUCTURE_TYPE.LIST_ACCESS } as unknown as Statement)).toThrow("top: Missing the following properties: index, left");

            expect(() => validate({ type: STRUCTURE_TYPE.LIST_ACCESS, index: { type: STRUCTURE_TYPE.VARIABLE }, left: variable('foo') } as unknown as Statement)).toThrow("top.index: Missing the following properties: name");

            expect(() => validate({ type: STRUCTURE_TYPE.LIST_ACCESS, index: { type: STRUCTURE_TYPE.VARIABLE, name: 'foo' }, left: { type: STRUCTURE_TYPE.VARIABLE }, } as unknown as Statement)).toThrow("top.left: Missing the following properties: name");
        });

        it('should validate comparison group', () => {
            expect(() => validate({ type: STRUCTURE_TYPE.COMPARISON_GROUP, left: variable('foo'), right: variable('foo'), operator: COMPARISON_GROUP_OPERATOR.AND })).not.toThrow();

            expect(() => validate({ type: STRUCTURE_TYPE.COMPARISON_GROUP, right: variable('foo'), operator: COMPARISON_GROUP_OPERATOR.AND } as unknown as Statement)).toThrow('top: Missing the following properties: left');

            expect(() => validate({ type: STRUCTURE_TYPE.COMPARISON_GROUP, left: variable('foo'), operator: COMPARISON_GROUP_OPERATOR.AND } as unknown as Statement)).toThrow('top: Missing the following properties: right');

            expect(() => validate({ type: STRUCTURE_TYPE.COMPARISON_GROUP, left: variable('foo'), right: variable('foo') } as unknown as Statement)).toThrow('top: Missing the following properties: operator');

            expect(() => validate({ type: STRUCTURE_TYPE.COMPARISON_GROUP, left: variable('foo'), right: variable('foo'), operator: 'stub' } as unknown as Statement)).toThrow('top: Invalid operator: stub');

            expect(() => validate({ type: STRUCTURE_TYPE.COMPARISON_GROUP, left: { type: STRUCTURE_TYPE.VARIABLE } as unknown as Statement, right: variable('foo'), operator: COMPARISON_GROUP_OPERATOR.AND })).toThrow('top.left: Missing the following properties: name');

            expect(() => validate({ type: STRUCTURE_TYPE.COMPARISON_GROUP, left: variable('foo'), right: { type: STRUCTURE_TYPE.VARIABLE } as unknown as Statement, operator: COMPARISON_GROUP_OPERATOR.AND })).toThrow('top.right: Missing the following properties: name');
        });

        it('should validate negation', () => {
            expect(() => validate({type: STRUCTURE_TYPE.NEGATE, child: variable('foo')})).not.toThrow();

            expect(() => validate({type: STRUCTURE_TYPE.NEGATE} as unknown as Statement)).toThrow('top: Missing the following properties: child');

            expect(() => validate({type: STRUCTURE_TYPE.NEGATE, child: { type: STRUCTURE_TYPE.VARIABLE } as unknown as Statement })).toThrow('top.child: Missing the following properties: name');
        });

        it('should validate for_of', () => {
            expect(() => validate({type: STRUCTURE_TYPE.FOR_OF, variable: variable('foo'), input: variable('foo'), children: [variable('foo')]})).not.toThrow();

            expect(() => validate({type: STRUCTURE_TYPE.FOR_OF, input: variable('foo'), children: [variable('foo')]} as unknown as Statement)).toThrow('top: Missing the following properties: variable');

            expect(() => validate({type: STRUCTURE_TYPE.FOR_OF, variable: variable('foo'), children: [variable('foo')]} as unknown as Statement)).toThrow('top: Missing the following properties: input');

            expect(() => validate({type: STRUCTURE_TYPE.FOR_OF, variable: variable('foo'), input: variable('foo')} as unknown as Statement)).toThrow('top: Missing the following properties: children');

            expect(() => validate({type: STRUCTURE_TYPE.FOR_OF, variable: { type: STRUCTURE_TYPE.VARIABLE } as unknown as Statement, input: variable('foo'), children: [variable('foo')]})).toThrow('top.variable: Missing the following properties: name');

            expect(() => validate({type: STRUCTURE_TYPE.FOR_OF, variable: variable('foo'), input: { type: STRUCTURE_TYPE.VARIABLE } as unknown as Statement, children: [variable('foo')]})).toThrow('top.input: Missing the following properties: name');

            expect(() => validate({type: STRUCTURE_TYPE.FOR_OF, variable: variable('foo'), input: variable('foo'), children: [{ type: STRUCTURE_TYPE.VARIABLE } as unknown as Statement]})).toThrow('top.children.variable(0): Missing the following properties: name');
        });
    });
});