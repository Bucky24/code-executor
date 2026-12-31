import { Executor } from "../src/executor";
import {
    number,
    callFunction,
    conditional,
    comparison,
    variable,
    createFunction,
    assign,
    math,
    returnFn,
    cls,
 } from "../src/helpers";
import {
    STRUCTURE_TYPE,
    VALUE_TYPE,
    COMPARISON_OPERATOR,
    MATH_OPERATOR,
    Context,
    COMPARISON_GROUP_OPERATOR,
} from "../src/types";

describe('Executor', () => {
    describe('execute', () => {
        it('should assign a variable', async () => {
            const code = { type: STRUCTURE_TYPE.ASSIGNMENT, left: { type: STRUCTURE_TYPE.VARIABLE, name: 'foo' }, right: number(1) };
            const executor = new Executor(code);

            await executor.execute();

            expect(executor.getTopLevelContext().variables).toEqual({ foo: number(1) });
        });

        it('should throw an error when re-declaring a variable', async () => {
            const code = [
                assign('foo', number(1)),
                assign('foo', number(2), true),
            ];
            const executor = new Executor(code);

            await expect(executor.execute()).rejects.toThrow('Attempt to redeclare variable foo is invalid');
        });

        it('should be able to assign a variable to another variable', async () => {
            const code = [
                assign('foo', number(1)),
                assign('bar', variable('foo')),
            ];
            const executor = new Executor(code);

            await executor.execute();

            expect(executor.getTopLevelContext().variables).toEqual({ foo: number(1), bar: number(1) });
        });

        it('should handle a string correctly', async () => {
            const code = { type: STRUCTURE_TYPE.ASSIGNMENT, left: { type: STRUCTURE_TYPE.VARIABLE, name: 'foo' }, right: { type: STRUCTURE_TYPE.STRING, value: "hello" } };
            const executor = new Executor(code);

            await executor.execute();

            expect(executor.getTopLevelContext().variables).toEqual({ foo: { type: VALUE_TYPE.STRING, value: "hello" } });
        });

        describe('function call', () => {
            it('should call a global context function', async () => {
                const code = { type: STRUCTURE_TYPE.FUNCTION_CALL, name: variable('foo'), arguments: [] };
                let called = false;
                const context = Executor.createContext({}, { foo: () => {
                    called = true;
                }});
                const executor = new Executor(code, context);

                await executor.execute();
                expect(called).toBe(true);
            });
            
            it('should fail if the function is not found', async () => {
                const code = { type: STRUCTURE_TYPE.FUNCTION_CALL, name: variable('foo'), arguments: [] };
                const executor = new Executor(code);

                await expect(async () => await executor.execute()).rejects.toThrow("Variable foo not found");
            });

            it('should fail to call a function that is not a function', async () => {
                const code = [
                    { type: STRUCTURE_TYPE.ASSIGNMENT, left: { type: STRUCTURE_TYPE.VARIABLE, name: 'foo'}, right: number(1) },
                    { type: STRUCTURE_TYPE.FUNCTION_CALL, name: variable('foo'), arguments: [] },
                ];
                const executor = new Executor(code);

                await expect(async () => await executor.execute()).rejects.toThrow("foo is not a function");
            });

            it('should pass arguments to the function', async () => {
                const code = { type: STRUCTURE_TYPE.FUNCTION_CALL, name: variable('foo'), arguments: [ number(1) ] };
                let args = null;
                let calledContext = null;
                const context = Executor.createContext({}, { foo: (arg: unknown, context: Context) => {
                    args = arg;
                    calledContext = context;
                }});
                const executor = new Executor(code, context);

                await executor.execute();

                expect(args).toEqual([{ type: VALUE_TYPE.NUMBER, value: 1 }]);
                expect(calledContext).toStrictEqual({
                    parent: context,
                    variables: {},
                });
            });

            it('should handle return value of raw function', async() => {
                const code = assign('blar', callFunction(variable('foo'), []));
                let calledContext: Context | null = null;
                const context = Executor.createContext({}, { foo: (arg: unknown, context: Context) => {
                    calledContext = context;
                    return {
                        type: VALUE_TYPE.NUMBER,
                        value: 6,
                    };
                }});
                const executor = new Executor(code, context);

                await executor.execute();

                expect((calledContext as unknown as Context).variables).toEqual({
                    blar: {
                        type: VALUE_TYPE.NUMBER,
                        value: 6,
                    },
                });
            });
        });

        describe('comparisons', () => {
            it('should handle equals', async () => {
                let code = { type: STRUCTURE_TYPE.COMPARISON, left: number(1), right: number(1), operator: COMPARISON_OPERATOR.EQUAL };
                let executor = new Executor(code);

                let result = await executor.execute();

                expect(result).toEqual({ type: VALUE_TYPE.BOOLEAN, value: true });

                code = { type: STRUCTURE_TYPE.COMPARISON, left: number(1), right: number(2), operator: COMPARISON_OPERATOR.EQUAL };
                executor = new Executor(code);

                result = await executor.execute();

                expect(result).toEqual({ type: VALUE_TYPE.BOOLEAN, value: false });
            });

            it('should handle not equals', async () => {
                let code = { type: STRUCTURE_TYPE.COMPARISON, left: number(1), right: number(2), operator: COMPARISON_OPERATOR.NOT_EQUAL };
                let executor = new Executor(code);

                let result = await executor.execute();

                expect(result).toEqual({ type: VALUE_TYPE.BOOLEAN, value: true });

                code = { type: STRUCTURE_TYPE.COMPARISON, left: number(1), right: number(1), operator: COMPARISON_OPERATOR.NOT_EQUAL };
                executor = new Executor(code);

                result = await executor.execute();

                expect(result).toEqual({ type: VALUE_TYPE.BOOLEAN, value: false });
            });

            it('should handle greater than', async () => {
                let code = { type: STRUCTURE_TYPE.COMPARISON, left: number(2), right: number(1), operator: COMPARISON_OPERATOR.GREATER_THAN };
                let executor = new Executor(code);

                let result = await executor.execute();

                expect(result).toEqual({ type: VALUE_TYPE.BOOLEAN, value: true });

                code = { type: STRUCTURE_TYPE.COMPARISON, left: number(1), right: number(1), operator: COMPARISON_OPERATOR.GREATER_THAN };
                executor = new Executor(code);

                result = await executor.execute();

                expect(result).toEqual({ type: VALUE_TYPE.BOOLEAN, value: false });


                code = { type: STRUCTURE_TYPE.COMPARISON, left: number(1), right: number(2), operator: COMPARISON_OPERATOR.GREATER_THAN };
                executor = new Executor(code);

                result = await executor.execute();

                expect(result).toEqual({ type: VALUE_TYPE.BOOLEAN, value: false });
                
            });

            it('should handle less than', async () => {
                let code = { type: STRUCTURE_TYPE.COMPARISON, left: number(1), right: number(2), operator: COMPARISON_OPERATOR.LESS_THAN };
                let executor = new Executor(code);

                let result = await executor.execute();

                expect(result).toEqual({ type: VALUE_TYPE.BOOLEAN, value: true });

                code = { type: STRUCTURE_TYPE.COMPARISON, left: number(1), right: number(1), operator: COMPARISON_OPERATOR.LESS_THAN };
                executor = new Executor(code);

                result = await executor.execute();

                expect(result).toEqual({ type: VALUE_TYPE.BOOLEAN, value: false });

                code = { type: STRUCTURE_TYPE.COMPARISON, left: number(2), right: number(1), operator: COMPARISON_OPERATOR.LESS_THAN };
                executor = new Executor(code);

                result = await executor.execute();

                expect(result).toEqual({ type: VALUE_TYPE.BOOLEAN, value: false });
            });

            it('should handle greater than or equal', async () => {
                let code = { type: STRUCTURE_TYPE.COMPARISON, left: number(2), right: number(1), operator: COMPARISON_OPERATOR.GREATER_THAN_OR_EQUAL };
                let executor = new Executor(code);

                let result = await executor.execute();

                expect(result).toEqual({ type: VALUE_TYPE.BOOLEAN, value: true });

                code = { type: STRUCTURE_TYPE.COMPARISON, left: number(1), right: number(1), operator: COMPARISON_OPERATOR.GREATER_THAN_OR_EQUAL };
                executor = new Executor(code);

                result = await executor.execute();

                expect(result).toEqual({ type: VALUE_TYPE.BOOLEAN, value: true });


                code = { type: STRUCTURE_TYPE.COMPARISON, left: number(1), right: number(2), operator: COMPARISON_OPERATOR.GREATER_THAN_OR_EQUAL };
                executor = new Executor(code);

                result = await executor.execute();

                expect(result).toEqual({ type: VALUE_TYPE.BOOLEAN, value: false });
            });

            it('should handle less than or equal', async () => {
                let code = { type: STRUCTURE_TYPE.COMPARISON, left: number(1), right: number(2), operator: COMPARISON_OPERATOR.LESS_THAN_OR_EQUAL };
                let executor = new Executor(code);

                let result = await executor.execute();

                expect(result).toEqual({ type: VALUE_TYPE.BOOLEAN, value: true });

                code = { type: STRUCTURE_TYPE.COMPARISON, left: number(1), right: number(1), operator: COMPARISON_OPERATOR.LESS_THAN_OR_EQUAL };
                executor = new Executor(code);

                result = await executor.execute();

                expect(result).toEqual({ type: VALUE_TYPE.BOOLEAN, value: true });


                code = { type: STRUCTURE_TYPE.COMPARISON, left: number(2), right: number(1), operator: COMPARISON_OPERATOR.LESS_THAN_OR_EQUAL };
                executor = new Executor(code);

                result = await executor.execute();

                expect(result).toEqual({ type: VALUE_TYPE.BOOLEAN, value: false });
            });

            it('should handle variables', async () => {
                const code = [
                    assign('foo', number(1)),
                    { type: STRUCTURE_TYPE.COMPARISON, left: variable('foo'), right: variable('foo'), operator: COMPARISON_OPERATOR.EQUAL },
                ];
                const executor = new Executor(code);

                const result = await executor.execute();

                expect(result).toEqual({ type: VALUE_TYPE.BOOLEAN, value: true });
            });
        });

        describe('conditionals', () => {
            it('should execute the children if the condition is true', async () => {
                const code =[
                    { type: STRUCTURE_TYPE.CONDITIONAL, condition: { type: STRUCTURE_TYPE.COMPARISON, left: number(1), right: number(1), operator: COMPARISON_OPERATOR.EQUAL }, children: [{ type: STRUCTURE_TYPE.FUNCTION_CALL, name: variable('foo'), arguments: [] }] },
                ];
                let called = false;
                const context = Executor.createContext({}, { foo: () => {
                    called = true;
                }});
                const executor = new Executor(code, context);

                await executor.execute();

                expect(called).toBe(true);
            });

            it('should not execute the children if the condition is false', async () => {
                const code = [
                    { type: STRUCTURE_TYPE.CONDITIONAL, condition: { type: STRUCTURE_TYPE.COMPARISON, left: number(2), right: number(1), operator: COMPARISON_OPERATOR.EQUAL }, children: [{ type: STRUCTURE_TYPE.FUNCTION_CALL, name: variable('foo'), arguments: [] }] },
                ];
                let called = false;
                const context = Executor.createContext({}, { foo: () => {
                    called = true;
                }});
                const executor = new Executor(code, context);

                await executor.execute();

                expect(called).toBe(false);
            });

            it('should pass through return value and not execute further children', async () => {
                const code = [
                    { type: STRUCTURE_TYPE.CONDITIONAL, condition: { type: STRUCTURE_TYPE.COMPARISON, left: number(1), right: number(1), operator: COMPARISON_OPERATOR.EQUAL }, children: [{ type: STRUCTURE_TYPE.RETURN, children: [number(5)] }, { type: STRUCTURE_TYPE.FUNCTION_CALL, name: variable('foo'), arguments: [] }] },
                ]; 
                let called = false;
                const context = Executor.createContext({}, { foo: () => {
                    called = true;
                }});
                const executor = new Executor(code, context);

                const result = await executor.execute();

                expect(result).toEqual({
                    type: VALUE_TYPE.RETURN_VALUE,
                    value: {
                        type: VALUE_TYPE.NUMBER,
                        value: 5,
                    },
                });
                expect(called).toBe(false);
            });
        });

        describe('conditional group', () => {
            it('should execute the first child that matches', async () => {
                const code = [
                    {
                        type: STRUCTURE_TYPE.CONDITIONAL_GROUP,
                        children: [
                            conditional(comparison(number(1), number(1), COMPARISON_OPERATOR.EQUAL), [callFunction(variable('foo'), [])]),
                            conditional(comparison(number(2), number(1), COMPARISON_OPERATOR.EQUAL), [callFunction(variable('bar'), [])]),
                        ],
                    },
                ];
                let calledFoo = false;
                let calledBar = false;
                const context = Executor.createContext({}, {
                    foo: () => {
                        calledFoo = true;
                    },
                    bar: () => {
                        calledBar = true;
                    },
                });
                const executor = new Executor(code, context);

                await executor.execute();

                expect(calledFoo).toBe(true);
                expect(calledBar).toBe(false);
            });

            it('should execute the first child that matches even if it not the first child', async () => {
                const code = [
                    {
                        type: STRUCTURE_TYPE.CONDITIONAL_GROUP,
                        children: [
                            conditional(comparison(number(2), number(1), COMPARISON_OPERATOR.EQUAL), [callFunction(variable('foo'), [])]),
                            conditional(comparison(number(1), number(1), COMPARISON_OPERATOR.EQUAL), [callFunction(variable('bar'), [])]),
                        ],
                    },
                ];
                let calledFoo = false;
                let calledBar = false;
                const context = Executor.createContext({}, {
                    foo: () => {
                        calledFoo = true;
                    },
                    bar: () => {
                        calledBar = true;
                    },
                });
                const executor = new Executor(code, context);

                await executor.execute();

                expect(calledFoo).toBe(false);
                expect(calledBar).toBe(true);
            });

            it('should execute finally if any children match', async () => {
                const code = [
                    {
                        type: STRUCTURE_TYPE.CONDITIONAL_GROUP,
                        children: [
                            conditional(comparison(number(1), number(1), COMPARISON_OPERATOR.EQUAL), [callFunction(variable('foo'), [])]),
                        ],
                        finally: callFunction(variable('bar'), []),
                    },
                ];
                let calledFoo = false;
                let calledBar = false;
                const context = Executor.createContext({}, {
                    foo: () => {
                        calledFoo = true;
                    },
                    bar: () => {
                        calledBar = true;
                    },
                });
                const executor = new Executor(code, context);

                await executor.execute();

                expect(calledFoo).toBe(true);
                expect(calledBar).toBe(true);
            });

            it('should execute finally if no children match', async () => {
                const code = [
                    {
                        type: STRUCTURE_TYPE.CONDITIONAL_GROUP,
                        children: [
                            conditional(comparison(number(2), number(1), COMPARISON_OPERATOR.EQUAL), [callFunction(variable('foo'), [])]),
                        ],
                        finally: callFunction(variable('bar'), []),
                    },
                ];
                let calledFoo = false;
                let calledBar = false;
                const context = Executor.createContext({}, {
                    foo: () => {
                        calledFoo = true;
                    },
                    bar: () => {
                        calledBar = true;
                    },
                });
                const executor = new Executor(code, context);

                await executor.execute();

                expect(calledFoo).toBe(false);
                expect(calledBar).toBe(true);
            });

            it('should return immediately if return value detected and not execute finally', async () => {
                const code = [
                    {
                        type: STRUCTURE_TYPE.CONDITIONAL_GROUP,
                        children: [
                            conditional(comparison(number(1), number(1), COMPARISON_OPERATOR.EQUAL), [returnFn(number(5)),callFunction(variable('foo'), [])]),
                            conditional(comparison(number(1), number(1), COMPARISON_OPERATOR.EQUAL), [callFunction(variable('bar'), [])]),
                        ],
                        finally: callFunction(variable('bar'), []),
                    },
                ];
                let calledFoo = false;
                let calledBar = false;
                const context = Executor.createContext({}, {
                    foo: () => {
                        calledFoo = true;
                    },
                    bar: () => {
                        calledBar = true;
                    },
                });
                const executor = new Executor(code, context);

                const result = await executor.execute();

                expect(calledFoo).toBe(false);
                expect(calledBar).toBe(false);
                expect(result).toEqual({
                    type: VALUE_TYPE.RETURN_VALUE,
                    value: {
                        type: VALUE_TYPE.NUMBER,
                        value: 5,
                    },
                });
            });
        });

        it('should be able to assign a function', async () => {
            const code = { type: STRUCTURE_TYPE.ASSIGNMENT, left: variable('foo'), right: { type: STRUCTURE_TYPE.FUNCTION, parameters: [], children: [] }};
            const executor = new Executor(code);
    
            await executor.execute();
            
            expect(executor.getTopLevelContext().variables.foo).toEqual(
                expect.objectContaining({ type: VALUE_TYPE.FUNCTION, parameters: [], children: [] })
            );
        });
    
        it('should be able to create a function', async () => {
            const code = { type: STRUCTURE_TYPE.FUNCTION, parameters: [], children: [], name: 'foo' };
            const executor = new Executor(code);
    
            await executor.execute();
            
            expect(executor.getTopLevelContext().variables.foo).toEqual(
                expect.objectContaining({ type: VALUE_TYPE.FUNCTION, name: 'foo', parameters: [], children: [] })
            );
        });
    
        describe('internal function calls', () => {
            it('should be able to call an internal function', async () => {
                const code = [
                    assign('myvar', number(2)),
                    createFunction('foo', [], [assign('myvar', number(3))]),
                    callFunction(variable('foo'), []),
                ];
                const executor = new Executor(code);
    
                await executor.execute();
    
                expect(executor.getTopLevelContext().variables.myvar).toEqual(number(3));
            });
    
            it('should be able to handle arguments into an internal function', async () => {
                const code = [
                    assign('myvar', number(2)),
                    createFunction('foo', [variable('arg')], [assign('myvar', variable('arg'))]),
                    callFunction(variable('foo'), [number(1)]),
                ];
                const executor = new Executor(code);
    
                await executor.execute();
    
                expect(executor.getTopLevelContext().variables.myvar).toEqual(number(1));
            });

            it('should be able to call a function that is defined after the call site', async () => {
                const code = [
                    assign('myvar', number(2)),
                    callFunction(variable('foo'), [number(1)]),
                    createFunction('foo', [variable('arg')], [assign('myvar', variable('arg'))]),
                ];
                const executor = new Executor(code);
    
                await executor.execute();
    
                expect(executor.getTopLevelContext().variables.myvar).toEqual(number(1));
            });

            it('should handle the return value of an internal function', async () => {
                const code = [
                    assign('myvar', number(2)),
                    createFunction('foo', [], [returnFn(number(3))]),
                    assign('myvar', callFunction(variable('foo'), [])),
                ];
                const executor = new Executor(code);
    
                await executor.execute();
    
                expect(executor.getTopLevelContext().variables.myvar).toEqual(number(3));
            });

            it('should use the context in which an internal function was created', async () => {
                const code = [
                    createFunction('foo', [], [
                        assign('bar', number(5)),
                        returnFn(createFunction(undefined, [], [
                            assign('bar', math(variable('bar'), number(1), MATH_OPERATOR.ADD)),
                            returnFn(variable('bar')),
                        ])),
                    ]),
                    assign('fn', callFunction(variable('foo'), [])),
                    assign('bar1', callFunction(variable('fn'), [])),
                    assign('bar2', callFunction(variable('fn'), [])),
                ];
                const executor = new Executor(code);
    
                await executor.execute();

                expect(executor.getTopLevelContext().variables.bar1).toEqual(number(6));
                expect(executor.getTopLevelContext().variables.bar2).toEqual(number(7));
            });

            it('should allow shadowing variables in the parent context', async () => {
                const code = [
                    assign('bar', number(4)),
                    createFunction('foo', [], [
                        // create a shadowed version of bar
                        assign('bar', number(5), true),
                        returnFn(createFunction(undefined, [], [
                            // should update the shadowed version in the parent
                            assign('bar', math(variable('bar'), number(1), MATH_OPERATOR.ADD)),
                            returnFn(variable('bar')),
                        ])),
                    ]),
                    assign('fn', callFunction(variable('foo'), [])),
                    assign('bar1', callFunction(variable('fn'), [])),
                    assign('bar2', callFunction(variable('fn'), [])),
                ];
                const executor = new Executor(code);
    
                await executor.execute();

                expect(executor.getTopLevelContext().variables.bar1).toEqual(number(6));
                expect(executor.getTopLevelContext().variables.bar2).toEqual(number(7));
                // original variable should remain unchanged
                expect(executor.getTopLevelContext().variables.bar).toEqual(number(4));
            });

            it('should correctly use variable values passed in as arguments', async () => {
                const code = [
                    assign('bar', number(4)),
                    createFunction('foo', [variable('bar')], [
                        returnFn(math(variable('bar'), number(1), MATH_OPERATOR.ADD))
                    ]),
                    assign('bar1', callFunction(variable('foo'), [variable('bar')])),
                ];
                const executor = new Executor(code);
    
                await executor.execute();

                expect(executor.getTopLevelContext().variables.bar1).toEqual(number(5));
                // original variable should remain unchanged
                expect(executor.getTopLevelContext().variables.bar).toEqual(number(4));
            });
        });

        describe('block', () => {
            it('should be able to execute a block', async () => {
                const code = [
                    assign('myvar', number(2)),
                    { type: STRUCTURE_TYPE.BLOCK, children: [assign('myvar', number(3)),]}
                ];
                const executor = new Executor(code);
        
                await executor.execute();

                expect(executor.getTopLevelContext().variables.myvar).toEqual(number(3));
            });

            it('should pass a return value through', async () => {
                const code = [
                    { type: STRUCTURE_TYPE.BLOCK, children: [returnFn(number(3)),]}
                ];
                const executor = new Executor(code);
        
                const result = await executor.execute();

                expect(result).toEqual({
                    type: VALUE_TYPE.RETURN_VALUE,
                    value: {
                        type: VALUE_TYPE.NUMBER,
                        value: 3,
                    },
                });
            });
        });

        describe('loops', () => {
            it('should execute a loop for as long as the condition is true', async () => {
                const code = [
                    assign('myvar', number(0)),
                    { type: STRUCTURE_TYPE.LOOP, condition: comparison(variable('myvar'), number(3), COMPARISON_OPERATOR.LESS_THAN), children: [assign('myvar', math(variable('myvar'), number(1), MATH_OPERATOR.ADD))] },
                ];
                const executor = new Executor(code);

                await executor.execute();

                expect(executor.getTopLevelContext().variables.myvar).toEqual(number(3));
            });

            it('should execute the pre condition', async () => {
                const code = [
                    assign('myvar', number(0)),
                    { type: STRUCTURE_TYPE.LOOP, pre: assign('loop', number(0)), condition: comparison(variable('loop'), number(3), COMPARISON_OPERATOR.LESS_THAN), children: [
                        assign('loop', math(variable('loop'), number(1), MATH_OPERATOR.ADD)),
                        assign('myvar', variable('loop')),
                    ] },
                ];
                const executor = new Executor(code);

                await executor.execute();

                expect(executor.getTopLevelContext().variables.myvar).toEqual(number(3));
            });

            it('should execute the post condition', async () => {
                const code = [
                    assign('myvar', number(0)),
                    { type: STRUCTURE_TYPE.LOOP, pre: assign('loop', number(0)), condition: comparison(variable('loop'), number(3), COMPARISON_OPERATOR.LESS_THAN), post: assign('loop', math(variable('loop'), number(1), MATH_OPERATOR.ADD)), children: [assign('myvar', variable('loop'))] },
                ];
                const executor = new Executor(code);

                await executor.execute();

                // the loop will run 3 times, but the post condition will be executed after the loop so it only runs 2 times
                expect(executor.getTopLevelContext().variables.myvar).toEqual(number(2));
            });

            it('should pass though return value and quit loop when returning', async () => {
                const code = [
                    assign('myvar', number(0)),
                    { type: STRUCTURE_TYPE.LOOP, condition: comparison(variable('myvar'), number(3), COMPARISON_OPERATOR.LESS_THAN), children: [assign('myvar', math(variable('myvar'), number(1), MATH_OPERATOR.ADD)), conditional(comparison(variable('myvar'), number(1), COMPARISON_OPERATOR.GREATER_THAN_OR_EQUAL),[returnFn(number(5))])] },
                ];
                const executor = new Executor(code);

                const result = await executor.execute();

                expect(executor.getTopLevelContext().variables.myvar).toEqual(number(1));
                expect(result).toEqual({
                    type: VALUE_TYPE.RETURN_VALUE,
                    value: {
                        type: VALUE_TYPE.NUMBER,
                        value: 5,
                    },
                });
            });

            it('should do a new context per loop', async () => {
                const code = [
                    {
                        type: STRUCTURE_TYPE.LOOP,
                        condition: comparison(variable('myvar'), number(3), COMPARISON_OPERATOR.LESS_THAN),
                        pre: assign('myvar', number(0), true),
                        post: assign('myvar', math(variable('myvar'), number(1), MATH_OPERATOR.ADD)),
                        children: [
                            // a declaration will fail if the contxt is saved per loop
                            assign('foo', variable('myvar'), true),
                        ],
                    },
                ];

                const executor = new Executor(code);

                await executor.execute();

                // myvar should be inside the loop context and not exist outside the loop
                expect(executor.getTopLevelContext().variables.myvar).toBeFalsy();
            });
        });

        describe('math', () => {
            it('should be able to add two numbers', async () => {
                const code = [
                    assign('myvar', math(number(1), number(2), MATH_OPERATOR.ADD)),
                ];
                const executor = new Executor(code);

                await executor.execute();

                expect(executor.getTopLevelContext().variables.myvar).toEqual(number(3));
            });

            it('should be able to subtract two numbers', async () => {
                const code = [
                    assign('myvar', math(number(1), number(2), MATH_OPERATOR.SUBTRACT)),
                ];
                const executor = new Executor(code);

                await executor.execute();

                expect(executor.getTopLevelContext().variables.myvar).toEqual(number(-1));
            });

            it('should be able to multiply two numbers', async () => {
                const code = [
                    assign('myvar', math(number(2), number(2), MATH_OPERATOR.MULTIPLY)),
                ];
                const executor = new Executor(code);

                await executor.execute();

                expect(executor.getTopLevelContext().variables.myvar).toEqual(number(4));
            });

            it('should be able to divide two numbers', async () => {
                const code = [
                    assign('myvar', math(number(4), number(2), MATH_OPERATOR.DIVIDE)),
                ];

                const executor = new Executor(code);

                await executor.execute();

                expect(executor.getTopLevelContext().variables.myvar).toEqual(number(2));
            });

            it('should be able to modulo two numbers', async () => {
                const code = [
                    assign('myvar', math(number(5), number(2), MATH_OPERATOR.MODULO)),
                ];

                const executor = new Executor(code);

                await executor.execute();

                expect(executor.getTopLevelContext().variables.myvar).toEqual(number(1));
            });
        });

        it('should be able to create an object', async () => {
            const code = [
                assign('myvar', { type: STRUCTURE_TYPE.OBJECT, properties: { foo: number(2) }}),
            ];
            const executor = new Executor(code);

            await executor.execute();

            expect(executor.getTopLevelContext().variables.myvar).toEqual({ type: VALUE_TYPE.OBJECT, value: { foo: { type: VALUE_TYPE.NUMBER, value: 2 }}});
        });

        describe('paths', () => {
            it('should handle paths', async () => {
                const code = [
                    assign('myvar', { type: STRUCTURE_TYPE.OBJECT, properties: { foo: number(2) }}),
                    { type: STRUCTURE_TYPE.PATH, path: ['foo'], left: variable('myvar') },
                ];
                const executor = new Executor(code);

                const result = await executor.execute();

                expect(result).toEqual({ type: VALUE_TYPE.NUMBER, value: 2 });
            });

            it('should error if the path is invalid', async () => {
                const code = [
                    assign('myvar', { type: STRUCTURE_TYPE.OBJECT, properties: { foo: number(2) }}),
                    { type: STRUCTURE_TYPE.PATH, path: ['bar'], left: variable('myvar') },
                ];
                const executor = new Executor(code);

                await expect(async () => await executor.execute()).rejects.toThrow("Invalid path: bar");
            });

            it('should nest more than one level', async () => {
                const code = [
                    assign('myvar', { type: STRUCTURE_TYPE.OBJECT, properties: { foo: { type: STRUCTURE_TYPE.OBJECT, properties: { bar: number(2) } } }}),
                    { type: STRUCTURE_TYPE.PATH, path: ['foo', 'bar'], left: variable('myvar') },
                ];
                const executor = new Executor(code);

                const result = await executor.execute();

                expect(result).toEqual({ type: VALUE_TYPE.NUMBER, value: 2 });
            });

            it('should call a function as part of a path', async () => {
                const code = [
                    assign('foo', number(3)),
                    assign('myvar', { type: STRUCTURE_TYPE.OBJECT, properties: { foo: { type: STRUCTURE_TYPE.OBJECT, properties: { bar: createFunction(undefined, [], [assign('foo', number(4))]) } } }}),
                    callFunction({ type: STRUCTURE_TYPE.PATH, path: ['foo', 'bar'], left: variable('myvar')}, []),
                ];
                const executor = new Executor(code);

                await executor.execute();

                expect(executor.getTopLevelContext().variables.foo).toEqual({ type: VALUE_TYPE.NUMBER, value: 4});
            });
        });

        describe('classes', () => {
            it('should allow calling a function on a class', async () => {
                const code = [
                    assign('myVar', number(3)),
                    cls('foo', [{ type: STRUCTURE_TYPE.BLOCK, children: [{ type: STRUCTURE_TYPE.FUNCTION, parameters: [], name: 'bar', children: [assign('myVar', number(4))] }]}]),
                    callFunction({ type: STRUCTURE_TYPE.PATH, left: variable('foo'), path: ['bar']}, []),
                ];

                const executor = new Executor(code);

                await executor.execute();

                expect(executor.getTopLevelContext().variables.myVar).toEqual({ type: VALUE_TYPE.NUMBER, value: 4});
            });
        });

        describe('comments', () => {
            it('should ignore a comment completely', async () => {
                const code = [
                    { type: STRUCTURE_TYPE.COMMENT, comment: 'assign' },
                    assign('myVar', number(3)),
                ];

                const executor = new Executor(code);

                await executor.execute();

                expect(executor.getTopLevelContext().variables.myVar).toEqual({ type: VALUE_TYPE.NUMBER, value: 3});
            });
        });

        describe('raw', () => {
            it('should throw an error if given raw', async () => {
                const code = [
                    { type: STRUCTURE_TYPE.RAW, code: 'foo' },
                ];

                const executor = new Executor(code);

                await expect(() => executor.execute()).rejects.toThrow('Executor cannot handle RAW nodes');
            });
        });

        describe('lists', () => {
            it('should handle a list correctly', async () => {
                const code = [
                    assign('foo', { type: STRUCTURE_TYPE.LIST, children: [number(1), number(2)]}),
                    assign('bar', { type: STRUCTURE_TYPE.LIST_ACCESS, left: variable('foo'), index: number(0) }),
                ];

                const executor = new Executor(code);

                await executor.execute();

                expect(executor.getTopLevelContext().variables.bar).toEqual({ type: VALUE_TYPE.NUMBER, value: 1});
            });

            it('should handle a nested list accessor', async () => {
                const code = [
                    createFunction('foo', [], [
                        returnFn({ type: STRUCTURE_TYPE.LIST, children: [
                            { type: STRUCTURE_TYPE.LIST, children: [
                                number(5),
                            ]},
                        ]}),
                    ]),
                    assign('bar', { type: STRUCTURE_TYPE.LIST_ACCESS, left: { type: STRUCTURE_TYPE.LIST_ACCESS, left: callFunction(variable('foo'), []), index: number(0) }, index: number(0) }),
                ];

                const executor = new Executor(code);

                await executor.execute();

                expect(executor.getTopLevelContext().variables.bar).toEqual({ type: VALUE_TYPE.NUMBER, value: 5});
            });

            it('should handle a variable as a list accessor', async () => {
                const code = [
                    assign('foo', number(0), true),
                    assign('bar', { type: STRUCTURE_TYPE.LIST, children: [number(5)] }, true),
                    assign('baz', { type: STRUCTURE_TYPE.LIST_ACCESS, left: variable('bar'), index: variable('foo') }),
                ];

                const executor = new Executor(code);

                await executor.execute();

                expect(executor.getTopLevelContext().variables.baz).toEqual({ type: VALUE_TYPE.NUMBER, value: 5});
            });

            it('should throw on an accessor that is non-numeric', async () => {
                const code = [
                    assign('foo', { type: STRUCTURE_TYPE.STRING, value: 'blah' }, true),
                    assign('bar', { type: STRUCTURE_TYPE.LIST, children: [number(5)] }, true),
                    assign('baz', { type: STRUCTURE_TYPE.LIST_ACCESS, left: variable('bar'), index: variable('foo') }),
                ];

                const executor = new Executor(code);

                await expect(executor.execute()).rejects.toThrow('LIST_ACCESS index expects a NUMBER');
            });

            it('should throw on an accessor that is not a whole number', async () => {
                const code = [
                    assign('foo', number(1.5), true),
                    assign('bar', { type: STRUCTURE_TYPE.LIST, children: [number(5)] }, true),
                    assign('baz', { type: STRUCTURE_TYPE.LIST_ACCESS, left: variable('bar'), index: variable('foo') }),
                ];

                const executor = new Executor(code);

                await expect(executor.execute()).rejects.toThrow('List index must be a whole number');
            });
        });

        describe('conditional groups', () => {
            it('should handle an or where one matches', async () => {
                const code = [{
                    type: STRUCTURE_TYPE.COMPARISON_GROUP,
                    left: comparison(number(5), number(6), COMPARISON_OPERATOR.LESS_THAN),
                    right: comparison(number(4), number(5), COMPARISON_OPERATOR.EQUAL),
                    operator: COMPARISON_GROUP_OPERATOR.OR,
                }];

                const executor = new Executor(code);

                const result = await executor.execute();

                expect(result).toStrictEqual({ type: VALUE_TYPE.BOOLEAN, value: true });
            });

            it('should handle an or where both matches', async () => {
                const code = [{
                    type: STRUCTURE_TYPE.COMPARISON_GROUP,
                    left: comparison(number(5), number(6), COMPARISON_OPERATOR.LESS_THAN),
                    right: comparison(number(4), number(5), COMPARISON_OPERATOR.NOT_EQUAL),
                    operator: COMPARISON_GROUP_OPERATOR.OR,
                }];

                const executor = new Executor(code);

                const result = await executor.execute();

                expect(result).toStrictEqual({ type: VALUE_TYPE.BOOLEAN, value: true });
            });

            it('should handle an or where neither matches', async () => {
                const code = [{
                    type: STRUCTURE_TYPE.COMPARISON_GROUP,
                    left: comparison(number(5), number(6), COMPARISON_OPERATOR.GREATER_THAN),
                    right: comparison(number(4), number(5), COMPARISON_OPERATOR.EQUAL),
                    operator: COMPARISON_GROUP_OPERATOR.OR,
                }];

                const executor = new Executor(code);

                const result = await executor.execute();

                expect(result).toStrictEqual({ type: VALUE_TYPE.BOOLEAN, value: false });
            });

            it('should handle an and where one matches', async () => {
                const code = [{
                    type: STRUCTURE_TYPE.COMPARISON_GROUP,
                    left: comparison(number(5), number(6), COMPARISON_OPERATOR.LESS_THAN),
                    right: comparison(number(4), number(5), COMPARISON_OPERATOR.EQUAL),
                    operator: COMPARISON_GROUP_OPERATOR.AND,
                }];

                const executor = new Executor(code);

                const result = await executor.execute();

                expect(result).toStrictEqual({ type: VALUE_TYPE.BOOLEAN, value: false });
            });

            it('should handle an and where both matches', async () => {
                const code = [{
                    type: STRUCTURE_TYPE.COMPARISON_GROUP,
                    left: comparison(number(5), number(6), COMPARISON_OPERATOR.LESS_THAN),
                    right: comparison(number(4), number(5), COMPARISON_OPERATOR.NOT_EQUAL),
                    operator: COMPARISON_GROUP_OPERATOR.AND,
                }];

                const executor = new Executor(code);

                const result = await executor.execute();

                expect(result).toStrictEqual({ type: VALUE_TYPE.BOOLEAN, value: true });
            });

            it('should handle an and where neither matches', async () => {
                const code = [{
                    type: STRUCTURE_TYPE.COMPARISON_GROUP,
                    left: comparison(number(5), number(6), COMPARISON_OPERATOR.GREATER_THAN),
                    right: comparison(number(4), number(5), COMPARISON_OPERATOR.EQUAL),
                    operator: COMPARISON_GROUP_OPERATOR.AND,
                }];

                const executor = new Executor(code);

                const result = await executor.execute();

                expect(result).toStrictEqual({ type: VALUE_TYPE.BOOLEAN, value: false });
            });
        });

        describe('negation', () => {
            it('should negate a true correctly', async () => {
                const code = [{
                    type: STRUCTURE_TYPE.NEGATE,
                    child: comparison(number(5), number(6), COMPARISON_OPERATOR.NOT_EQUAL),
                }];

                const executor = new Executor(code);

                const result = await executor.execute();

                expect(result).toStrictEqual({ type: VALUE_TYPE.BOOLEAN, value: false });
            });

            it('should negate a false correctly', async () => {
                const code = [{
                    type: STRUCTURE_TYPE.NEGATE,
                    child: comparison(number(5), number(6), COMPARISON_OPERATOR.EQUAL),
                }];

                const executor = new Executor(code);

                const result = await executor.execute();

                expect(result).toStrictEqual({ type: VALUE_TYPE.BOOLEAN, value: true });
            });
        });

        describe('for of', () => {
            it('should error if a non-list is given', async () => {
                const code = [
                    assign('foo', number(5)),
                    {
                        type: STRUCTURE_TYPE.FOR_OF,
                        input: variable('foo'),
                        variable: variable('bar'),
                        children: []
                    },
                ];

                const executor = new Executor(code);

                await expect(executor.execute()).rejects.toThrow('Expected list in FOR_OF, got number');
            });

            it('should error if a non-variable is given', async () => {
                const code = [
                    assign('list', { type: STRUCTURE_TYPE.LIST, children: [number(2), number(4)]}),
                    {
                        type: STRUCTURE_TYPE.FOR_OF,
                        input: variable('list'),
                        variable: number(5),
                        children: []
                    },
                ];

                const executor = new Executor(code);

                await expect(executor.execute()).rejects.toThrow('Expected variable name for "variable" in FOR_OF, got number');
            });

            it('should only run as many times as there are items in the list', async () => {
                const code = [
                    assign('count', number(0)),
                    assign('list', { type: STRUCTURE_TYPE.LIST, children: [number(2), number(4)]}),
                    {
                        type: STRUCTURE_TYPE.FOR_OF,
                        input: variable('list'),
                        variable: variable('foo'),
                        children: [
                            assign('count', math(variable('count'), number(1), MATH_OPERATOR.ADD)),
                        ],
                    },
                ];

                const executor = new Executor(code);

                await executor.execute();

                expect(executor.getTopLevelContext().variables.count).toStrictEqual({ type: VALUE_TYPE.NUMBER, value: 2});
            });

            it('should make the item available to the context', async () => {
                const code = [
                    assign('sum', number(0)),
                    assign('list', { type: STRUCTURE_TYPE.LIST, children: [number(2), number(4)]}),
                    {
                        type: STRUCTURE_TYPE.FOR_OF,
                        input: variable('list'),
                        variable: variable('foo'),
                        children: [
                            assign('sum', math(variable('sum'), variable('foo'), MATH_OPERATOR.ADD)),
                        ],
                    },
                ];

                const executor = new Executor(code);

                await executor.execute();

                expect(executor.getTopLevelContext().variables.sum).toStrictEqual({ type: VALUE_TYPE.NUMBER, value: 6});
            });
        });

        describe('language settings', () => {
            it('should respect treatEmptyListAsFalse', async () => {
                const code = [
                    assign('foo', { type: STRUCTURE_TYPE.LIST, children: [] }),
                    assign('bar', number(0)),
                    conditional(variable('foo'), [assign('bar', number(1))]),
                ];

                let executor = new Executor(code);
                await executor.execute();

                // first test, conditional should fire
                expect(executor.getTopLevelContext().variables.bar).toStrictEqual({ type: VALUE_TYPE.NUMBER, value: 1 });

                executor = new Executor(code, undefined, { treatEmptyListAsFalse: true });
                await executor.execute();

                // second test, conditional should not fire
                expect(executor.getTopLevelContext().variables.bar).toStrictEqual({ type: VALUE_TYPE.NUMBER, value: 0 });
            });

            it('should respect throwOnBadListIndex', async () => {
                let code = [
                    assign('foo', { type: STRUCTURE_TYPE.LIST, children: [number(0)] }),
                    assign('bar', { type: STRUCTURE_TYPE.LIST_ACCESS, left: variable('foo'), index: number(1)}),
                ];

                let executor = new Executor(code);
                await executor.execute();

                // first test, should be no error but give null as the result
                expect(executor.getTopLevelContext().variables.bar).toStrictEqual({ type: VALUE_TYPE.NULL });

                // second test should throw
                executor = new Executor(code, undefined, { throwOnBadListIndex: true });
                await expect(executor.execute()).rejects.toThrow('List index out of bounds');

                code = [
                    assign('foo', { type: STRUCTURE_TYPE.LIST, children: [number(0)] }),
                    assign('bar', { type: STRUCTURE_TYPE.LIST_ACCESS, left: variable('foo'), index: number(-1)}),
                ];

                executor = new Executor(code);
                await executor.execute();

                // third test, should give null
                expect(executor.getTopLevelContext().variables.bar).toStrictEqual({ type: VALUE_TYPE.NULL });

                // fourth test, should throw
                executor = new Executor(code, undefined, { throwOnBadListIndex: true });
                await expect(executor.execute()).rejects.toThrow('List index out of bounds');
            });

            it('should respect enforceFunctionParamCount', async () => {
                let code = [
                    createFunction('foo', [variable('bar')], []),
                    callFunction(variable('foo'), []),
                ];
                let executor = new Executor(code);
                // first test, should be no error
                await expect(executor.execute()).resolves.not.toThrow();

                code = [
                    createFunction('foo', [variable('bar')], []),
                    callFunction(variable('foo'), []),
                ];
                executor = new Executor(code, undefined, { enforceFunctionParamCount: true });
                // second test, should error
                await expect(executor.execute()).rejects.toThrow('Function foo expects 1 arguments, but received 0');

                code = [
                    createFunction('foo', [variable('bar')], []),
                    callFunction(variable('foo'), [number(5), number(5)]),
                ];
                executor = new Executor(code);
                // third test, should be no error
                await expect(executor.execute()).resolves.not.toThrow();

                code = [
                    createFunction('foo', [variable('bar')], []),
                    callFunction(variable('foo'), [number(5), number(5)]),
                ];
                executor = new Executor(code, undefined, { enforceFunctionParamCount: true });
                // fourth test, should error
                await expect(executor.execute()).rejects.toThrow('Function foo expects 1 arguments, but received 2');
            });
        });
    });

    describe('getValueFor', () => {
        it('should return expected data for a bool', async () => {
            const executor = new Executor([]);
            
            const result = executor.getValueFor({ variables: {} }, { type: VALUE_TYPE.BOOLEAN, value: true });

            expect(result).toBe(true);
        });

        it('should return expected data for a number', async () => {
            const executor = new Executor([]);
            
            const result = executor.getValueFor({ variables: {} }, { type: VALUE_TYPE.NUMBER, value: 7 });

            expect(result).toBe(7);
        });

        it('should return expected data for a string', async () => {
            const executor = new Executor([]);
            
            const result = executor.getValueFor({ variables: {} }, { type: VALUE_TYPE.STRING, value: "hi" });

            expect(result).toBe("hi");
        });

        it('should return expected data for a null', async () => {
            const executor = new Executor([]);
            
            const result = executor.getValueFor({ variables: {} }, { type: VALUE_TYPE.NULL });

            expect(result).toBe(null);
        });

        it('should return expected data for a function', async () => {
            const executor = new Executor([]);
            
            const result = executor.getValueFor({ variables: {} }, { type: VALUE_TYPE.FUNCTION });

            expect(result).toBe("__FUNCTION__");
        });

        it('should return expected data for an object', async () => {
            const executor = new Executor([]);
            
            const result = executor.getValueFor({ variables: {} }, { type: VALUE_TYPE.OBJECT, value: {} });

            expect(result).toBe("__OBJECT__");
        });

        it('should return nested data for a return value', async () => {
            const executor = new Executor([]);
            
            const result = executor.getValueFor({ variables: {} }, { type: VALUE_TYPE.RETURN_VALUE, value: { type: VALUE_TYPE.OBJECT, value: {} }});

            expect(result).toBe("__OBJECT__");
        });
    });
});