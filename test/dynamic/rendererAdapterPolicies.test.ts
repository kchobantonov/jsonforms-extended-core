import { expect, it, vi } from 'vite-plus/test';
import {
  createConditionEvaluator,
  createDynamicExpressionLoader,
  createDynamicRendererAdapter,
  dynamicBoundValue,
  mergeRendererOptions,
} from '../../src/index.js';

it('shares an in-flight evaluator load, retries a failure and then evaluates synchronously', async () => {
  const descriptor = {};
  const scope = { data: { name: 'Ada' } };
  const expression = vi.fn(() => 'Ada');
  const load = vi
    .fn<() => Promise<{ expression: typeof expression }>>()
    .mockRejectedValueOnce(new Error('unavailable'))
    .mockResolvedValue({ expression });
  const lazy = createDynamicExpressionLoader(load);
  expect(lazy.dynamicUiExpressionsReady()).toBe(false);
  expect(() =>
    lazy.evaluateDynamicExpression(descriptor, 'data.name', scope),
  ).toThrow('not ready');
  const first = lazy.loadDynamicUiExpressions();
  expect(lazy.loadDynamicUiExpressions()).toBe(first);
  await expect(first).rejects.toThrow('unavailable');
  await lazy.loadDynamicUiExpressions();
  expect(lazy.dynamicUiExpressionsReady()).toBe(true);
  expect(lazy.evaluateDynamicExpression(descriptor, 'data.name', scope)).toBe(
    'Ada',
  );
  expect(expression).toHaveBeenCalledWith(descriptor, 'data.name', scope);
  expect(load).toHaveBeenCalledTimes(2);
});

it('builds the renderer adapter with a fixed literal scope and optional expression evaluation', () => {
  const adapter = createDynamicRendererAdapter(
    Object.is,
    () => 'resolved',
    () => true,
  );
  const authored = { type: 'Control', scope: '#/properties/a~1b' };
  expect(dynamicBoundValue(authored, { c: { 'a/b': 'Ada' } }, ['c'])).toBe(
    'Ada',
  );
  expect(dynamicBoundValue({ type: 'Label' }, {}, [])).toBeUndefined();
  expect(
    adapter.resolveDynamicUi(authored, { data: {}, path: '' }).element,
  ).toBe(authored);
  expect(
    adapter.createDynamicUiMemo()({ element: authored, failures: [] }).element,
  ).toBe(authored);
  expect(
    adapter.evaluateResourceParams({ query: 'Ada' }, { data: {}, path: '' }),
  ).toEqual({ query: 'Ada' });
  expect(
    typeof adapter.createDynamicUiResolver(adapter.createDynamicUiCache()),
  ).toBe('function');
});

it('compiles a condition once per validator and root and preserves an explicit boolean', () => {
  const compile = vi.fn(() => (data: unknown) => data === 'draft');
  const evaluate = createConditionEvaluator(compile, () => 'draft');
  const validator = {};
  const root = {};
  const condition = {};
  expect(evaluate(validator, false, root, {})).toBe(false);
  expect(evaluate(validator, condition, root, {})).toBe(true);
  expect(evaluate(validator, condition, root, {})).toBe(true);
  expect(compile).toHaveBeenCalledTimes(1);
  evaluate(validator, condition, {}, {});
  evaluate({}, condition, root, {});
  expect(compile).toHaveBeenCalledTimes(3);
});

it('replaces native option bags and arrays while merging ordinary records', () => {
  const base = {
    monaco: { tabSize: 4 },
    agGridOptions: { rows: 20 },
    choices: [1, 2],
    appearance: { tone: 'muted' },
  };
  const local = {
    monaco: { readOnly: true },
    agGridOptions: {},
    choices: [3],
    appearance: { width: 4 },
  };
  const result = mergeRendererOptions(base, local);
  expect(result).toEqual({
    monaco: { readOnly: true },
    agGridOptions: {},
    choices: [3],
    appearance: { tone: 'muted', width: 4 },
  });
  expect(result.choices).not.toBe(local.choices);
  expect(result.monaco).not.toBe(local.monaco);
});
