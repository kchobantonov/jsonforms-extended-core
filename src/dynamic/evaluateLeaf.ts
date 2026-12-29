import { isPlainRecord } from './dataShape.js';
import { dynamicPath, renderDynamicPathTemplate } from './pathTemplate.js';
import type { EvaluateDynamicExpression } from './types.js';

export function evaluateDynamicLeaf(
  value: unknown,
  roots: Record<string, unknown>,
  trustedFunctions: boolean,
  evaluateExpression: EvaluateDynamicExpression,
  urlTemplate = false,
): unknown {
  if (typeof value === 'function') {
    if (!trustedFunctions) throw Error('trusted functions are disabled');
    const result = value(roots);
    if (result instanceof Promise) throw Error('asynchronous dynamic function');
    return result;
  }
  if (!isPlainRecord(value)) return value;
  const keys = Object.keys(value);
  if (keys.length !== 1) return value;
  const key = keys[0];
  const property = Object.getOwnPropertyDescriptor(value, key);
  if (!property || !('value' in property))
    throw Error('descriptor contains a getter');
  if (key === 'literal') return property.value;
  if (!['bind', 'expression', 'template'].includes(key)) return value;
  if (typeof property.value !== 'string')
    throw Error('descriptor source must be a string');
  if (key === 'bind') return dynamicPath(property.value, roots);
  if (key === 'template')
    return renderDynamicPathTemplate(property.value, roots, urlTemplate);
  return evaluateExpression(value, property.value, roots);
}
