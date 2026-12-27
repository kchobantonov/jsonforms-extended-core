import { createAjv } from '@jsonforms/core';
import * as codegen from 'ajv/dist/compile/codegen/index.js';
import { describe, expect, it } from 'vite-plus/test';
import { createTransformKeyword } from '../../src/ajv-transform/index.js';

describe('extended Ajv transform', () => {
  const ajv = createAjv({ strict: false }).addKeyword(
    createTransformKeyword(codegen)(),
  );

  it('mutates a nested string in the authored order before validating its enum', () => {
    const validate = ajv.compile({
      type: 'object',
      properties: {
        name: {
          type: 'string',
          transform: ['trim', 'startCase', 'toEnumCase'],
          enum: ['Ada Lovelace'],
        },
        category: {
          type: 'string',
          transform: ['trimLeft', 'trimRight', 'capitalize'],
        },
      },
    });
    const data = { name: ' ada_lovelace ', category: ' Notes ' };
    expect(validate(data)).toBe(true);
    expect(data).toEqual({ name: 'Ada Lovelace', category: 'Notes' });
  });

  it('compares enum values case-insensitively and preserves empty strings', () => {
    const validate = ajv.compile({
      type: 'array',
      items: {
        enum: ['', 'Constructor', false],
        transform: ['trim', 'toEnumCase'],
      },
    });
    const data = [' constructor ', ' ', false];
    expect(validate(data)).toBe(true);
    expect(data).toEqual(['Constructor', '', false]);
  });

  it('accepts empty chains and leaves root strings and other data types alone', () => {
    expect(ajv.compile({ transform: ['toUpperCase'] })('abc')).toBe(true);
    const validate = ajv.compile({
      properties: {
        untouched: { transform: [] },
        amount: { transform: ['toUpperCase'] },
      },
    });
    const data = { untouched: 'abc', amount: 6 };
    expect(validate(data)).toBe(true);
    expect(data).toEqual({ untouched: 'abc', amount: 6 });
  });

  it('rejects enum folding with duplicate keys or without enum', () => {
    expect(() => ajv.compile({ transform: ['toEnumCase'] })).toThrow(
      /requires "enum"/,
    );
    expect(() =>
      ajv.compile({ enum: ['A', 'a'], transform: ['toEnumCase'] }),
    ).toThrow(/unique/);
  });

  it('checks the declared transformation names', () => {
    expect(() => ajv.compile({ transform: ['unsupported'] })).toThrow();
  });
});
