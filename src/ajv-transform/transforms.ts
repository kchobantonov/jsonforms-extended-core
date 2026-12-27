import capitalize from 'lodash/capitalize.js';
import startCase from 'lodash/startCase.js';

export interface EnumCaseIndex {
  hash: Record<string, string | undefined>;
}

export type Transform = (input: string, enumCase?: EnumCaseIndex) => string;

export type TransformName =
  | 'trimStart'
  | 'trimEnd'
  | 'trimLeft'
  | 'trimRight'
  | 'trim'
  | 'toLowerCase'
  | 'toUpperCase'
  | 'toEnumCase'
  | 'capitalize'
  | 'startCase';

function enumKey(value: string) {
  return ':' + value.toLowerCase();
}

export const transform: Record<TransformName, Transform> = {
  trimStart: (input) => input.trimStart(),
  trimEnd: (input) => input.trimEnd(),
  trimLeft: (input) => input.trimStart(),
  trimRight: (input) => input.trimEnd(),
  trim: (input) => input.trim(),
  toLowerCase: (input) => input.toLowerCase(),
  toUpperCase: (input) => input.toUpperCase(),
  toEnumCase: (input, index) => index?.hash[enumKey(input)] ?? input,
  capitalize,
  startCase,
};

export function indexEnum(values: unknown): EnumCaseIndex {
  if (!Array.isArray(values))
    throw new Error('transform: "toEnumCase" requires "enum"');
  const index: EnumCaseIndex = { hash: {} };
  for (const value of values) {
    if (typeof value !== 'string') continue;
    const key = enumKey(value);
    if (Object.hasOwn(index.hash, key)) {
      throw new Error(
        'transform: "toEnumCase" requires all lowercased "enum" values to be unique',
      );
    }
    index.hash[key] = value;
  }
  return index;
}
