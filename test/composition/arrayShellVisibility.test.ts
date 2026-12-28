import { expect, it } from 'vite-plus/test';
import { expandComposedArrayShell } from '../../src/composition/arrayShell.js';

const items = { type: 'Slot', name: 'jsonformsExtended.array.items' };
const section = { type: 'Group', elements: [items] };
const pager = { type: 'Slot', name: 'jsonformsExtended.pagination.controls' };
const add = { type: 'Button', action: 'jsonformsExtended.array.add' };
const shell = {
  type: 'VerticalLayout',
  elements: [pager, section, add, pager],
};
const input = {
  items: [{ key: '1', detail: { type: 'Control' } }],
  paging: true,
  empty: false,
  resolveTemplate: () => undefined,
};

it.each([items, section])(
  'keeps the authored shell when %o is hidden',
  (hidden) => {
    const view = expandComposedArrayShell(shell, {
      ...input,
      isVisible: (element) => element !== hidden,
    });
    expect(view).toMatchObject({
      valid: true,
      itemsVisible: false,
      pagerCount: 0,
      root: {
        kind: 'element',
        children:
          hidden === items
            ? [{ element: section, children: [] }, { element: add }]
            : [{ element: add }],
      },
    });
    expect(expandComposedArrayShell(shell, input)).toMatchObject({
      valid: true,
      itemsVisible: true,
      pagerCount: 2,
    });
  },
);

it('rejects an invalid authored placement even when it is hidden', () => {
  const invalid = { ...shell, elements: [section, section] };
  expect(
    expandComposedArrayShell(invalid, {
      ...input,
      isVisible: (element) => element !== section,
    }),
  ).toMatchObject({ valid: false });
});

it('accepts a custom sequence promise only for custom layout parents', () => {
  const options = { ...input, acceptsSequence: () => true };
  const pane = {
    ...shell,
    options: { variant: 'splitter' },
    elements: [items, pager],
  };
  expect(expandComposedArrayShell(pane, options)).toMatchObject({
    valid: false,
  });
  const custom = { type: 'CustomLayout', elements: [items, pager] };
  expect(expandComposedArrayShell(custom, options)).toMatchObject({
    valid: true,
  });
});
