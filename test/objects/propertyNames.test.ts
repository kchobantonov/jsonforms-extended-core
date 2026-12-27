import { expect, it } from 'vite-plus/test';
import {
  additionalPropertyNameSchema,
  assignOwnProperty,
  propertyNameIsTaken,
} from '../../src/index.js';

it('combines local property-name constraints and closed object patterns', () => {
  const propertyNames = { minLength: 3 };
  expect(
    additionalPropertyNameSchema(
      {
        propertyNames,
        additionalProperties: false,
        patternProperties: { '^ref_': {} },
      },
      () => undefined,
    ),
  ).toEqual({
    type: 'string',
    allOf: [propertyNames, { anyOf: [{ pattern: '^ref_' }] }],
  });
  expect(
    additionalPropertyNameSchema(
      { propertyNames: { $ref: '#/$defs/deny' } },
      () => false,
    ),
  ).toEqual({
    type: 'string',
    allOf: [{ not: {} }],
  });
  expect(
    additionalPropertyNameSchema({ propertyNames: false }, () => undefined),
  ).toEqual({
    type: 'string',
    allOf: [{ not: {} }],
  });
  expect(additionalPropertyNameSchema({}, () => undefined)).toEqual({
    type: 'string',
  });
});

it('permits the current name and treats only literal own or reserved properties as taken', () => {
  const schema = { properties: { defined: {} } };
  const data = assignOwnProperty({}, '__proto__', 'own');
  expect(Object.getPrototypeOf(data)).toBe(Object.prototype);
  expect(propertyNameIsTaken(schema, '__proto__', data, undefined, [])).toBe(
    true,
  );
  expect(propertyNameIsTaken(schema, '__proto__', data, '__proto__', [])).toBe(
    false,
  );
  expect(propertyNameIsTaken(schema, 'toString', data, undefined, [])).toBe(
    false,
  );
  expect(propertyNameIsTaken(schema, 'defined', data, undefined, [])).toBe(
    true,
  );
  expect(
    propertyNameIsTaken(schema, 'system', data, undefined, ['system']),
  ).toBe(true);
});
