import { isPlainRecord } from '../dynamic/dataShape.js';
import { evaluateDynamicResourceParams } from '../dynamic/resourceParameters.js';
import type {
  DynamicUiEnvironment,
  EvaluateDynamicExpression,
} from '../dynamic/types.js';
import type { ResourceRequest } from './types.js';

export interface ResourceDeclaration {
  alias: string;
  declaration: unknown;
}

export function resourceDeclarations(element: object): ResourceDeclaration[] {
  const value = Object.getOwnPropertyDescriptor(element, '$resources');
  if (!value || !('value' in value) || !isPlainRecord(value.value)) return [];
  return Object.entries(Object.getOwnPropertyDescriptors(value.value)).map(
    ([alias, property]) => ({
      alias,
      declaration: 'value' in property ? property.value : undefined,
    }),
  );
}

export function resourceRequest(
  entry: ResourceDeclaration,
  environment: DynamicUiEnvironment,
  evaluateExpression: EvaluateDynamicExpression,
): ResourceRequest {
  const declaration = entry.declaration;
  if (!entry.alias.trim() || !isPlainRecord(declaration))
    throw Error('invalid resource declaration');
  const source = Object.getOwnPropertyDescriptor(declaration, 'source');
  const params = Object.getOwnPropertyDescriptor(declaration, 'params');
  if (
    !source ||
    !('value' in source) ||
    typeof source.value !== 'string' ||
    !source.value.trim() ||
    (params && !('value' in params))
  )
    throw Error('invalid resource declaration');
  return {
    source: source.value,
    params: evaluateDynamicResourceParams(
      params?.value,
      environment,
      evaluateExpression,
    ),
    origin: { path: environment.path, alias: entry.alias },
  };
}
