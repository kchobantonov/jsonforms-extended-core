import { expect, it } from 'vite-plus/test';
import type { LayoutElement } from '../../src/layout/context.js';
import {
  recoverTableLayoutChildren,
  resolveTableLayout,
  tableLayoutStructure,
} from '../../src/layout/tableLayout.js';

const label = { type: 'Label' };
const table = (rows: unknown[][]) => ({
  type: 'TableLayout',
  columns: [{}, {}, {}],
  rows,
});

it('retains origin columns and emits only uncovered empty cells', () => {
  const input = table([
    [{ element: label, colSpan: 2, rowSpan: 2 }, null, label],
    [null, null, null],
    [null, label, null],
  ]);
  const view = resolveTableLayout(input);
  expect(view?.rows.map((row) => row.map(({ column }) => column))).toEqual([
    [0, 2],
    [2],
    [0, 1, 2],
  ]);
  expect(view?.rows[0]?.[0]).toEqual({
    element: label,
    column: 0,
    colSpan: 2,
    rowSpan: 2,
  });
  expect(view?.rows[1]?.[0]?.element).toBeNull();
});

it.each([
  [[{ element: label, colSpan: 2 }, label, null]],
  [[null, null, { element: label, colSpan: 2 }]],
  [[{ element: label, rowSpan: 2 }, null, null]],
  [[{ element: label, colSpan: 0 }, null, null]],
  [[{ element: label, rowSpan: 1.5 }, null, null]],
  [
    [null, { element: label, rowSpan: 2 }, null],
    [{ element: label, colSpan: 2 }, null, null],
  ],
])('rejects invalid or overlapping spans %j', (...rows) => {
  expect(resolveTableLayout(table(rows))).toBeUndefined();
});

it('accepts headerless column counts and preserves direct child spans through projection', () => {
  const left = { ...label, options: { layout: { rowSpan: 2 } } };
  const input = {
    type: 'TableLayout',
    columns: 2,
    rows: [
      [left, label],
      [null, label],
    ],
  };
  const view = resolveTableLayout(input);
  expect(view?.columns).toEqual([]);
  expect(view?.rows.map((row) => row.map(({ column }) => column))).toEqual([
    [0, 1],
    [1],
  ]);
  const projected = tableLayoutStructure<LayoutElement>(input)?.replace([
    undefined,
    label,
    label,
  ]);
  expect(projected).toMatchObject({ columns: 2 });
  expect(projected && resolveTableLayout(projected)?.rows[0]?.[0]).toEqual({
    element: null,
    column: 0,
    colSpan: 1,
    rowSpan: 2,
  });
  expect(input.rows[0]?.[0]).toBe(left);
});

it('uses direct child column spans and gives descriptors ownership of their geometry', () => {
  const wide = { ...label, options: { layout: { colSpan: 2 } } };
  const layout = { type: 'TableLayout', columns: 2, rows: [[wide, null]] };
  expect(resolveTableLayout(layout)?.rows[0]).toHaveLength(1);
  expect(
    resolveTableLayout({
      ...layout,
      rows: [[{ element: wide }, null]],
    })?.rows[0],
  ).toHaveLength(2);
});

it('recovers authored occurrences in malformed geometry and allows their projection', () => {
  const header = { ...label, text: 'Header' };
  const origin = { ...label, text: 'Spanning origin' };
  const covered = { ...label, text: 'Covered child' };
  const input = {
    type: 'TableLayout',
    columns: [{ header }, {}],
    rows: [[{ element: origin, colSpan: 2 }, covered], [label]],
  };
  expect(resolveTableLayout(input)).toBeUndefined();
  expect(recoverTableLayoutChildren(input)).toEqual([
    header,
    origin,
    covered,
    label,
  ]);
  const projected = tableLayoutStructure<LayoutElement>(input)?.replace([
    header,
    origin,
    undefined,
    label,
  ]);
  expect(projected && recoverTableLayoutChildren(projected)).toEqual([
    header,
    origin,
    label,
  ]);
  expect(projected && resolveTableLayout(projected)).toBeUndefined();
});

it('projects captions in authored order and keeps column metadata', () => {
  const caption = { ...label, text: 'Release readiness' };
  const header = { ...label, text: 'Workstream' };
  const definition = { header, rowHeader: true, width: '12rem', align: 'end' };
  const input = { ...table([[label]]), columns: [definition], caption };
  expect(resolveTableLayout(input)).toMatchObject({
    caption,
    columns: [definition],
  });
  const structure = tableLayoutStructure<LayoutElement>(input);
  expect(structure?.children).toEqual([caption, header, label]);
  const projected = structure?.replace([undefined, undefined, label]);
  expect(projected && resolveTableLayout(projected)).toMatchObject({
    caption: undefined,
    columns: [{ ...definition, header: null }],
  });
});

it.each([
  { columns: [{ header: 'bad' }], rows: [[label]] },
  { columns: 0, rows: [[label]] },
  { rows: [[label]] },
  { columns: [null], rows: [[label]] },
  { columns: [{ header: label }], rows: { malformed: true } },
  { columns: 1, caption: 'bad', rows: [[label]] },
])('recovers valid occurrences from malformed table structure %j', (shape) => {
  const input = { type: 'TableLayout', ...shape };
  const replacement = { type: 'Control' };
  expect(resolveTableLayout(input)).toBeUndefined();
  expect(recoverTableLayoutChildren(input)).toEqual([label]);
  const patched = tableLayoutStructure<LayoutElement>(input)?.replace([
    replacement,
  ]);
  expect(patched && recoverTableLayoutChildren(patched)).toEqual([replacement]);
  expect(patched && resolveTableLayout(patched)).toBeUndefined();
});
