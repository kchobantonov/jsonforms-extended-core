import { describe, expect, it } from 'vite-plus/test';
import type { UISchemaElement } from '@jsonforms/core';
import { expandComposedArrayShell } from '../../src/index.js';

const slot = (name: string, options?: Record<string, unknown>) =>
  ({
    type: 'Slot',
    name: 'jsonformsExtended.' + name,
    options,
  }) as UISchemaElement;
const layout = (type: string, ...elements: UISchemaElement[]) =>
  ({ type, elements }) as UISchemaElement;
const detail = { type: 'Group', options: { layout: { span: 12, weight: 2 } } };
const options = {
  items: [
    { key: 'a', detail },
    { key: 'b', detail },
  ],
  empty: false,
  paging: true,
  resolveTemplate: () => undefined,
};

describe('composed array shell expansion', () => {
  it('emits sibling item occurrences with overrides without modifying registered detail', () => {
    const shell = layout(
      'VerticalLayout',
      layout('HorizontalLayout', slot('array.items', { layout: { span: 6 } })),
      slot('array.empty'),
      slot('pagination.controls'),
    );
    const result = expandComposedArrayShell(shell, options);
    expect(result.valid).toBe(true);
    if (!result.valid || result.root.kind !== 'element')
      throw new Error('Expected layout');
    expect(result.pagerCount).toBe(1);
    expect(result.root.children).toHaveLength(2);
    const row = result.root.children?.[0];
    if (row?.kind !== 'element') throw new Error('Expected row');
    expect(row.children).toEqual(
      options.items.map(({ key }) => ({
        kind: 'item',
        key,
        element: { ...detail, options: { layout: { span: 6, weight: 2 } } },
      })),
    );
    expect(detail.options.layout.span).toBe(12);
  });

  it('emits no item or pager placeholders for an empty unpaged collection', () => {
    const result = expandComposedArrayShell(
      layout(
        'VerticalLayout',
        slot('array.items'),
        slot('array.empty'),
        slot('pagination.controls'),
      ),
      { ...options, items: [], empty: true, paging: false },
    );
    expect(result).toMatchObject({
      valid: true,
      root: { children: [{ kind: 'empty' }] },
    });
  });

  it.each([
    layout('VerticalLayout'),
    layout('VerticalLayout', slot('array.items'), slot('array.items')),
    layout('Categorization', slot('array.items')),
    layout(
      'VerticalLayout',
      slot('array.items'),
      slot('array.empty'),
      slot('array.empty'),
    ),
    layout(
      'VerticalLayout',
      slot('array.items'),
      slot('object.additionalProperties'),
    ),
  ])('rejects invalid shell placements', (shell) => {
    expect(expandComposedArrayShell(shell, options)).toMatchObject({
      valid: false,
    });
  });

  it('keeps the authored shell when visibility hides the required item slot', () => {
    const items = slot('array.items');
    expect(
      expandComposedArrayShell(layout('VerticalLayout', items), {
        ...options,
        isVisible: (element) => element !== items,
      }),
    ).toMatchObject({
      valid: true,
      itemsVisible: false,
      root: { children: [] },
    });
  });

  it('supports a group body but rejects a single-child region', () => {
    expect(
      expandComposedArrayShell(layout('Group', slot('array.items')), options),
    ).toMatchObject({ valid: true });
    const header = { ...slot('array.items'), slot: 'header' };
    expect(
      expandComposedArrayShell(layout('Group', header), options),
    ).toMatchObject({ valid: false });
  });

  it('resolves templates and rejects cyclic or missing templates', () => {
    const template = { type: 'Template' };
    const shell = layout('VerticalLayout', template);
    expect(
      expandComposedArrayShell(shell, {
        ...options,
        resolveTemplate: () => slot('array.items'),
      }),
    ).toMatchObject({ valid: true });
    expect(
      expandComposedArrayShell(shell, {
        ...options,
        resolveTemplate: () => template,
      }),
    ).toMatchObject({ valid: false });
    expect(expandComposedArrayShell(shell, options)).toMatchObject({
      valid: false,
    });
  });
});

it('resolves ordinary named slots in the shell before expanding runtime item siblings', () => {
  const template = {
    type: 'Template',
    name: 'cards',
    elements: [
      { ...slot('array.items'), name: 'jsonformsExtended.array.items' },
      {
        type: 'VerticalLayout',
        name: 'contents',
        elements: [slot('array.items')],
      },
    ],
  } as UISchemaElement;
  const registered = layout('HorizontalLayout', {
    type: 'Slot',
    name: 'contents',
  } as UISchemaElement);
  expect(
    expandComposedArrayShell(template, {
      ...options,
      resolveTemplate: () => registered,
    }),
  ).toMatchObject({
    valid: true,
    root: {
      children: [
        {
          kind: 'element',
          children: [
            { kind: 'item', key: 'a' },
            { kind: 'item', key: 'b' },
          ],
        },
      ],
    },
  });
});
