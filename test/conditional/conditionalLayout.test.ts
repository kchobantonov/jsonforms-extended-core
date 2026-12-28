import { expect, it } from 'vite-plus/test';
import { createConditionalLayoutProjector } from '../../src/conditional/layoutProjection.js';
import { createLayoutContext } from '../../src/layout/context.js';

interface Element {
  type: string;
  scope?: string;
  elements?: Element[];
  slot?: string;
}
const layout = createLayoutContext<Element>();
const filter = createConditionalLayoutProjector<Element>(
  (_source, target) => target,
  () => ({ type: 'VerticalLayout', elements: [] }),
  layout,
);

it('retains authored positions across filtering and preserves the surviving child', () => {
  const omitted = { type: 'Control', scope: '#/properties/a~1b~0c' };
  const survivor = { type: 'Control', scope: '#/properties/name' };
  const group = { type: 'Group', elements: [omitted, survivor] };
  const known = new Set(['a/b~c', 'name']);
  const schema = { properties: { name: {} } };
  const filtered = filter(group, schema, known);
  expect(filtered.elements).toEqual([survivor]);
  expect(filtered.elements?.[0]).toBe(survivor);
  expect(layout.layoutChildKey(filtered.elements!, 0)).toBe(1);
  expect(layout.authoredLayout(filtered)).toBe(group);
  expect(filter(group, schema, known)).toBe(filtered);
  expect(filter(group, { properties: { name: {}, 'a/b~c': {} } }, known)).toBe(
    group,
  );
});

it('keeps an inactive template address without exposing the inactive control', () => {
  const template: Element = {
    type: 'Template',
    elements: [
      { type: 'Control', scope: '#/properties/a', slot: 'first' },
      { type: 'Control', scope: '#/properties/b', slot: 'second' },
    ],
  };
  const filtered = filter(
    template,
    { properties: { b: {} } },
    new Set(['a', 'b']),
  );
  expect(layout.isOmittedTemplateChild(filtered.elements?.[0])).toBe(true);
  expect(filtered.elements?.[1]).toBe(template.elements?.[1]);
  expect(
    filter({ type: 'Control', scope: '#/properties/a' }, {}, new Set(['a'])),
  ).toEqual({ type: 'VerticalLayout', elements: [] });
});

it('does not traverse control details or recurse indefinitely through cyclical UI schemas', () => {
  const control: Element = {
    type: 'Control',
    scope: '#/properties/child',
    elements: [{ type: 'Control', scope: '#/properties/other' }],
  };
  expect(filter(control, {}, new Set(['other']))).toBe(control);
  const cycle: Element = { type: 'Group', elements: [] };
  cycle.elements?.push(cycle);
  expect(filter(cycle, {}, new Set(['other']))).toBe(cycle);
});

it('omits inactive table content without shifting cells or removing authored headers', () => {
  const hidden = { type: 'Control', scope: '#/properties/branchOnly' };
  const surviving = { type: 'Control', scope: '#/properties/name' };
  const nested = { type: 'HorizontalLayout', elements: [hidden, surviving] };
  const unchangedRow = [surviving, null, null];
  const table = {
    type: 'TableLayout',
    columns: [{ header: hidden }, { header: surviving }, {}],
    rows: [[hidden, nested, null], unchangedRow],
  };
  const group = { type: 'Group', elements: [table] };
  const schema = { properties: { name: {} } };
  const known = new Set(['branchOnly', 'name']);
  const projected = filter(group, schema, known);
  const view = projected.elements?.[0] as typeof table;

  expect(view.columns).toEqual([{ header: null }, { header: surviving }, {}]);
  expect(view.columns[1]).toBe(table.columns[1]);
  expect(view.rows).toEqual([
    [null, { ...nested, elements: [surviving] }, null],
    unchangedRow,
  ]);
  expect(view.rows[1]).toBe(unchangedRow);
  expect(layout.authoredLayout(view)).toBe(table);
  expect(filter(group, schema, known)).toBe(projected);
  expect(
    filter(group, { properties: { branchOnly: {}, name: {} } }, known),
  ).toBe(group);
  expect(table.columns[0]?.header).toBe(hidden);
  expect(table.rows[0]?.[0]).toBe(hidden);
});

it('keeps a spanning descriptor when its editor is projected out', () => {
  const control = { type: 'Control', scope: '#/properties/branch' };
  const span = { element: control, colSpan: 2, rowSpan: 2 };
  const table = {
    type: 'TableLayout',
    columns: [{}, {}],
    rows: [
      [span, null],
      [null, null],
    ],
  };
  const view = filter(table, {}, new Set(['branch'])) as typeof table;
  expect(view.rows[0]).toEqual([{ ...span, element: null }, null]);
  expect(view.rows[1]).toBe(table.rows[1]);
  expect(table.rows[0]?.[0]).toBe(span);
});
