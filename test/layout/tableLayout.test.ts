import { expect, it } from 'vite-plus/test';
import { resolveTableLayout } from '../../src/layout/tableLayout.js';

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
