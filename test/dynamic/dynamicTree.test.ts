import { expect, it } from 'vite-plus/test';
import { createDynamicTreeProjection } from '../../src/dynamic/tree.js';
import { createLayoutContext } from '../../src/layout/context.js';

interface Node {
  type: string;
  elements?: Node[];
  options?: Record<string, unknown>;
  $dynamic?: unknown;
  $resources?: unknown;
  label?: string;
}

it('keeps immutable parent views and occurrence metadata through redispatch', () => {
  const projection = createDynamicTreeProjection<Node>();
  const layout = createLayoutContext<Node>();
  const tree = projection.createDynamicTreeResolver(layout);
  const staticChild: Node = { type: 'Label' };
  const child: Node = { type: 'Control', $dynamic: {} };
  const root: Node = { type: 'Group', elements: [staticChild, child] };
  const effectiveChild: Node = { ...child, label: 'Current' };
  const read = (node: Node) => ({
    failures: [],
    element: node === child ? effectiveChild : node,
  });
  const view = tree(root, read);
  expect(view.elements).toEqual([staticChild, effectiveChild]);
  expect(tree(root, read)).toBe(view);
  expect(projection.dynamicTreeAuthor(view)).toBe(root);
  expect(projection.dynamicPresentation(effectiveChild)?.element).toBe(
    effectiveChild,
  );
  const filtered = projection.retainDynamicPresentation(view, {
    ...view,
    elements: [],
  });
  expect(
    tree(filtered, () => {
      throw Error('already resolved');
    }),
  ).toBe(filtered);
  expect(projection.dynamicTreeAuthor(filtered)).toBe(root);
  expect(root.elements).toEqual([staticChild, child]);
  expect(layout.layoutChildKey(view.elements!, 1)).toBe(1);
});

it('ignores detail schemas and honors the host resource activation rule', () => {
  const detail: Node = { type: 'Group', $dynamic: {} };
  const collection: Node = { type: 'Control', options: { detail } };
  const declaration: Node = { type: 'Group', $resources: {} };
  const dynamic = createDynamicTreeProjection<Node>();
  const withResources = createDynamicTreeProjection<Node>(true);
  expect(dynamic.hasDynamicTree(collection)).toBe(false);
  expect(dynamic.hasDynamicTree(declaration)).toBe(false);
  expect(withResources.hasDynamicTree(declaration)).toBe(true);
});

it('caches static roots and does not cache a false branch caused by an ancestor on the stack', () => {
  const projection = createDynamicTreeProjection<Node>();
  const child: Node = { type: 'Group', elements: [] };
  const parent: Node = {
    type: 'Group',
    elements: [child, { type: 'Control', $dynamic: {} }],
  };
  child.elements?.push(parent);
  expect(projection.hasDynamicTree(parent)).toBe(true);
  expect(projection.hasDynamicTree(child)).toBe(true);
  let reads = 0;
  const stationary: Node = {
    type: 'Group',
    get elements() {
      reads++;
      return [];
    },
  };
  expect(projection.hasDynamicTree(stationary)).toBe(false);
  expect(
    projection.createDynamicTreeResolver()(stationary, () => {
      throw Error('static');
    }),
  ).toBe(stationary);
  expect(reads).toBe(1);
});

it('keeps omitted template children and memoizes unchanged child arrays', () => {
  const projection = createDynamicTreeProjection<Node>();
  const layout = createLayoutContext<Node>();
  const omitted = layout.omitTemplateChild({ type: 'Control', $dynamic: {} });
  const tree = projection.createDynamicTreeResolver(layout);
  expect(
    tree(omitted, () => {
      throw Error('omitted');
    }),
  ).toBe(omitted);
  const memo = projection.createDynamicChildrenMemo();
  const retained = memo([omitted]);
  expect(memo([omitted])).toBe(retained);
  expect(memo([])).not.toBe(retained);
});

it('discovers dynamic table headers and cells and retains positional structure and memoization', () => {
  const projection = createDynamicTreeProjection<Node>();
  const tree = projection.createDynamicTreeResolver();
  const header = { type: 'Label', $dynamic: {} };
  const control = { type: 'Control', $dynamic: {} };
  const staticRow = [{ type: 'Label' }, null];
  const table = {
    type: 'TableLayout',
    columns: [{ header }, {}],
    rows: [[{ element: control, colSpan: 2 }, null], staticRow],
  };
  const parent = { type: 'Group', elements: [table] };
  let currentHeader = { ...header, label: 'Current heading' };
  const currentControl = { ...control, label: 'Current cell' };
  const resolve = (node: Node) => ({
    failures: [],
    element:
      node === header
        ? currentHeader
        : node === control
          ? currentControl
          : node,
  });

  expect(projection.hasDynamicTree(parent)).toBe(true);
  const view = tree(parent, resolve);
  const projected = view.elements?.[0] as typeof table;
  expect(projected.columns[0]?.header).toBe(currentHeader);
  expect(projected.columns[1]).toBe(table.columns[1]);
  expect(projected.rows[0]).toEqual([
    { element: currentControl, colSpan: 2 },
    null,
  ]);
  expect(projected.rows[1]).toBe(staticRow);
  expect(tree(parent, resolve)).toBe(view);
  expect(projection.dynamicTreeAuthor(projected)).toBe(table);
  expect(projection.dynamicTreeAuthor(currentControl)).toBe(control);

  currentHeader = { ...currentHeader, label: 'New heading' };
  const updated = tree(parent, resolve).elements?.[0] as typeof table;
  expect(updated.columns[0]?.header).toBe(currentHeader);
  expect(updated.rows[0]).toEqual([
    { element: currentControl, colSpan: 2 },
    null,
  ]);
  expect(table.columns[0]?.header).toBe(header);
});
