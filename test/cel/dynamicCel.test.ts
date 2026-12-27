import { Environment } from '@marcbachmann/cel-js';
import { expect, it } from 'vite-plus/test';
import { createDynamicCelEvaluator } from '../../src/cel/dynamic.js';

it('reuses compiled CEL only while source and declared roots agree', () => {
  let compiled = 0;
  const evaluate = createDynamicCelEvaluator((options) => {
    compiled++;
    return new Environment(options);
  });
  const descriptor = {};
  expect(evaluate(descriptor, 'value + 2.0', { value: 3 })).toBe(5);
  expect(evaluate(descriptor, 'value + 2.0', { value: 4 })).toBe(6);
  expect(compiled).toBe(1);
  expect(evaluate(descriptor, 'value + 2.0', { value: 4, item: 0 })).toBe(6);
  expect(evaluate(descriptor, 'value + 3.0', { value: 4, item: 0 })).toBe(7);
  expect(compiled).toBe(3);
  expect(() => evaluate(descriptor, ' '.repeat(4097), {})).toThrow(/length/);
});

it('copies CEL results to JSON values and enforces safe number, depth and size bounds', () => {
  let result: unknown = [{ amount: 2n }];
  const evaluate = createDynamicCelEvaluator(() => ({
    registerVariable() {},
    parse() {
      return () => result;
    },
  }));
  const descriptor = {};
  expect(evaluate(descriptor, 'mock', {})).toEqual([{ amount: 2 }]);
  result = 9007199254740993n;
  expect(() => evaluate(descriptor, 'mock', {})).toThrow(/safe range/);
  result = Array.from({ length: 10_001 }, () => 0);
  expect(() => evaluate(descriptor, 'mock', {})).toThrow(/size limit/);
  const cycle: unknown[] = [];
  cycle.push(cycle);
  result = cycle;
  expect(() => evaluate(descriptor, 'mock', {})).toThrow(/cyclic/);
  result = Array.from({ length: 40 }).reduce(
    (value) => [value],
    null as unknown,
  );
  expect(() => evaluate(descriptor, 'mock', {})).toThrow(/depth limit/);
});
