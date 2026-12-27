import { describe, expect, it } from 'vite-plus/test';
import { localizeBulgarianValidation } from '../../src/localization/bulgarianValidation.js';

describe('Bulgarian validator messages', () => {
  it.each([
    ['required', { missingProperty: 'machineKey' }, 'полето е задължително'],
    ['anyOf', {}, 'трябва да съответства на схема в "anyOf"'],
    ['maxItems', { limit: 1 }, 'не трябва да има повече от 1 елемент'],
    ['minProperties', { limit: 2 }, 'не трябва да има по-малко от 2 полета'],
    ['exclusiveMinimum', { comparison: '>', limit: 4 }, 'трябва да бъде > 4'],
    [
      'dependentRequired',
      { depsCount: 2, deps: 'a, b', property: 'x' },
      'трябва да има полета a, b когато полето x е налично',
    ],
    [
      'dependencies',
      { depsCount: 1, deps: 'a', property: 'x' },
      'трябва да има поле a когато полето x е налично',
    ],
    [
      'discriminator',
      { error: 'tag', tag: 'kind' },
      'полето "kind" трябва да бъде низ',
    ],
    [
      'discriminator',
      { error: 'mapping', tag: 'kind' },
      'стойноста на полето "kind" трябва да бъде в oneOf',
    ],
    [
      'discriminator',
      { error: 'other' },
      'трябва да премине валидацията на ключовата дума "discriminator"',
    ],
    ['format', { format: 'email' }, 'трябва да съответства на формата "email"'],
    [
      'if',
      { failingKeyword: 'then' },
      'трябва да съответства на схемата "then"',
    ],
    ['maxLength', { limit: 1 }, 'не трябва да бъде по-дълго от 1 символ'],
    ['minLength', { limit: 2 }, 'не трябва да бъде по-късо от 2 символа'],
    ['multipleOf', { multipleOf: 3 }, 'трябва да бъде кратно на 3'],
    ['pattern', { pattern: 'abc' }, 'трябва да съответства на шаблон "abc"'],
    [
      'patternRequired',
      { missingPattern: '^a' },
      'трябва да има поле, което съответства на шаблон "^a"',
    ],
    ['type', { type: 'string' }, 'трябва да бъде string'],
    ['unevaluatedItems', { len: 2 }, 'не трябва да има повече от 2 елемента'],
    [
      'uniqueItems',
      { j: 2, i: 3 },
      'не трябва да има дублиращи се елементи (елементи ## 2 и 3 са идентични)',
    ],
    ['custom', {}, 'трябва да премине валидацията на ключовата дума "custom"'],
  ])(
    'localizes %s while leaving the diagnostic intact',
    (keyword, params, expected) => {
      const diagnostic = {
        keyword,
        params,
        message: 'Original',
        instancePath: '/field',
      };
      localizeBulgarianValidation([diagnostic]);
      expect(diagnostic).toEqual({
        keyword,
        params,
        instancePath: '/field',
        message: expected,
      });
    },
  );

  it('accepts the empty result of a validator', () => {
    expect(localizeBulgarianValidation(null)).toBeUndefined();
  });
});
