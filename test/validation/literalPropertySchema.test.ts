import { expect, it } from 'vite-plus/test';
import { literalPropertySchema } from '../../src/index.js';

it('rebundles local references only within schema positions', () => {
  const root = {
    $id: 'urn:example:root',
    definitions: { value: { type: 'string' } },
    properties: { next: { $ref: '#' } },
  };
  const selected = {
    $id: 'urn:example:value',
    allOf: [{ $ref: '#/definitions/value' }],
    default: { $ref: '#/definitions/value' },
    dependencies: { a: ['b'], c: { $ref: '#/definitions/value' } },
  };
  expect(literalPropertySchema<object>(selected, root)).toEqual({
    allOf: [{ $ref: '#/definitions/__jsonforms_root/definitions/value' }],
    default: selected.default,
    dependencies: {
      a: ['b'],
      c: { $ref: '#/definitions/__jsonforms_root/definitions/value' },
    },
    definitions: {
      __jsonforms_root: {
        definitions: root.definitions,
        properties: { next: { $ref: '#/definitions/__jsonforms_root' } },
      },
    },
  });
  expect(root.properties.next.$ref).toBe('#');
});
