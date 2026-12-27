import { findUISchema, type JsonSchema } from '@jsonforms/core';
import { expect, it } from 'vite-plus/test';
import { createEditorDetailResolver } from '../../src/layout/editorDetail.js';

const root: JsonSchema = {
  type: 'object',
  properties: { detail: { type: 'string' } },
};
const schemaPath = '#/properties/detail';
const { resolveEditorDetail } = createEditorDetailResolver(findUISchema);
const registry = [
  {
    tester: () => 30,
    uischema: { type: 'Control', scope: '#/properties/registered' },
  },
];
const defaultControl = {
  type: 'Control',
  scope: '#',
  options: { readonly: true },
};

it('preserves the existing editor fallback when the host gives no detail option', () => {
  expect(
    resolveEditorDetail(
      undefined,
      registry,
      root,
      schemaPath,
      'detail',
      root,
      defaultControl,
    ),
  ).toBe(defaultControl);
});

it('bypasses the registry and preserves generation intent through a nested Control', () => {
  const result = resolveEditorDetail(
    'generate',
    registry,
    root,
    schemaPath,
    'detail',
    root,
    defaultControl,
  );
  expect(result).toEqual({
    ...defaultControl,
    options: { readonly: true, detail: 'GENERATE' },
  });
  expect(defaultControl.options).toEqual({ readonly: true });
});

it('uses registry lookup and inline details according to the supplied upstream resolver', () => {
  expect(
    resolveEditorDetail(
      'REGISTERED',
      registry,
      root,
      schemaPath,
      'detail',
      root,
      defaultControl,
    ),
  ).toEqual(registry[0].uischema);
  const inline = { type: 'Group', elements: [] };
  expect(
    resolveEditorDetail(
      inline,
      registry,
      root,
      schemaPath,
      'detail',
      root,
      defaultControl,
    ),
  ).toBe(inline);
});
