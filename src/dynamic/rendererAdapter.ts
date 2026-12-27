import { scopeDataSegments } from '../layout/schemaScope.js';
import { dynamicCellValue } from './boundValue.js';
import { createDynamicUiCache, createDynamicUiMemo } from './cache.js';
import { evaluateDynamicResourceParams } from './resourceParameters.js';
import { createDynamicUiResolver } from './resolverCache.js';
import { resolveDynamicUi } from './resolveOverlay.js';
import type {
  DynamicUiCache,
  DynamicUiEnvironment,
  EvaluateDynamicExpression,
} from './types.js';

/** One lazy evaluator per renderer adapter. A failed load can be retried. */
export function createDynamicExpressionLoader(
  load: () => Promise<{ expression: EvaluateDynamicExpression }>,
) {
  let evaluator: EvaluateDynamicExpression | undefined;
  let pending: Promise<void> | undefined;

  const evaluateDynamicExpression: EvaluateDynamicExpression = (...args) => {
    if (!evaluator) throw new Error('CEL evaluator is not ready');
    return evaluator(...args);
  };

  function loadDynamicUiExpressions(): Promise<void> {
    return (pending ??= load()
      .then(({ expression }) => {
        evaluator = expression;
      })
      .catch((error) => {
        pending = undefined;
        throw error;
      }));
  }

  return {
    evaluateDynamicExpression,
    loadDynamicUiExpressions,
    dynamicUiExpressionsReady: () => evaluator !== undefined,
  };
}

export function dynamicBoundValue(
  authored: object,
  data: unknown,
  pathSegments: readonly string[],
): unknown {
  if (!('scope' in authored) || typeof authored.scope !== 'string')
    return undefined;
  return dynamicCellValue(data, [
    ...pathSegments,
    ...scopeDataSegments(authored.scope),
  ]);
}

export function createDynamicRendererAdapter<Element extends { type: string }>(
  equal: (left: unknown, right: unknown) => boolean,
  evaluate: EvaluateDynamicExpression,
  expressionsReady: () => boolean,
) {
  const resolve = (authored: Element, input: DynamicUiEnvironment) =>
    resolveDynamicUi(authored, input, evaluate);
  return {
    resolveDynamicUi: resolve,
    evaluateResourceParams: (params: unknown, input: DynamicUiEnvironment) =>
      evaluateDynamicResourceParams(params, input, evaluate),
    createDynamicUiMemo: () => createDynamicUiMemo<Element>(equal),
    createDynamicUiCache: createDynamicUiCache<Element>,
    createDynamicUiResolver: (shared?: DynamicUiCache<Element>) =>
      createDynamicUiResolver({ equal, expressionsReady, resolve }, shared),
  };
}
