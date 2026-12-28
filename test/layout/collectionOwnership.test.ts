import { expect, it } from 'vite-plus/test';
import { crossesNestedArray } from '../../src/layout/schemaScope.js';

it('keeps commands at the owning item and stops them at nested arrays', () => {
  const itemSchema = {
    type: 'object',
    properties: {
      nested: { type: 'object', properties: { lines: { type: 'array' } } },
    },
  };
  const item = { nested: { lines: ['Inner'] } };
  expect(
    crossesNestedArray(item, 'rows.0', 'rows.0', itemSchema, itemSchema),
  ).toBe(false);
  expect(
    crossesNestedArray(
      item,
      'rows.0',
      'rows.01.nested.lines',
      itemSchema,
      itemSchema,
    ),
  ).toBe(false);
  expect(
    crossesNestedArray(
      item,
      'rows.0',
      'rows.0.nested.lines',
      itemSchema,
      itemSchema,
    ),
  ).toBe(true);
  expect(
    crossesNestedArray(
      item,
      'rows.0',
      'rows.0.nested.lines.0',
      undefined,
      itemSchema,
    ),
  ).toBe(true);
  expect(
    crossesNestedArray(
      undefined,
      'rows.0',
      'rows.0.nested.lines.0',
      itemSchema,
      itemSchema,
    ),
  ).toBe(true);
  expect(
    crossesNestedArray(
      item,
      'rows.0',
      'rows.0.missing.path',
      itemSchema,
      itemSchema,
    ),
  ).toBe(false);
});
