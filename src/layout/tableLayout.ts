import type { LayoutElement } from './context.js';

type SpanningCell<Element> = {
  element: Element | null;
  colSpan?: number;
  rowSpan?: number;
};

type Cell<Element> = Element | SpanningCell<Element> | null;
type TableLayout<Element> = {
  columns: { header?: Element | null }[];
  rows: Cell<Element>[][];
};

const isElement = (element: unknown): element is LayoutElement =>
  !!element &&
  typeof element === 'object' &&
  'type' in element &&
  typeof element.type === 'string';

function isSpanningCell<Element extends LayoutElement>(
  cell: Cell<Element>,
): cell is SpanningCell<Element> {
  return (
    !!cell && typeof cell === 'object' && !('type' in cell) && 'element' in cell
  );
}

function cellElement<Element extends LayoutElement>(cell: Cell<Element>) {
  return isSpanningCell(cell) ? cell.element : cell;
}

function authoredTable<Element extends LayoutElement>(element: Element) {
  if (element.type !== 'TableLayout') return;
  const table = element as Element & TableLayout<Element>;
  const { columns, rows } = table;
  if (!Array.isArray(columns) || !columns.length || !Array.isArray(rows))
    return;
  if (
    columns.some(
      (column) =>
        !column ||
        typeof column !== 'object' ||
        (column.header != null && !isElement(column.header)),
    )
  )
    return;
  if (
    rows.some(
      (row) =>
        !Array.isArray(row) ||
        row.length !== columns.length ||
        row.some(
          (cell) =>
            cell !== null &&
            !isElement(cell) &&
            !(
              isSpanningCell(cell) &&
              (cell.element === null || isElement(cell.element))
            ),
        ),
    )
  )
    return;
  return table;
}

/** Enumerate authored children in header order, then row order. Keep empty positions on replacement. */
export function tableLayoutStructure<Element extends LayoutElement>(
  element: Element,
) {
  const table = authoredTable(element);
  if (!table) return;
  const { columns, rows } = table;
  const children: Element[] = [];
  for (const { header } of columns) {
    if (header) children.push(header);
  }
  for (const row of rows) {
    for (const cell of row) {
      const child = cellElement(cell);
      if (child) children.push(child);
    }
  }

  return {
    children,
    replace(next: readonly (Element | undefined)[]): Element {
      if (children.every((child, index) => child === next[index]))
        return element;
      let index = 0;
      const mappedColumns = columns.map((column) => {
        if (!column.header) return column;
        const header = next[index++] ?? null;
        return header === column.header ? column : { ...column, header };
      });
      const mappedRows = rows.map((row) => {
        const mapped = row.map((cell) => {
          const child = cellElement(cell);
          if (!child) return cell;
          const replacement = next[index++] ?? null;
          if (replacement === child) return cell;
          return isSpanningCell(cell)
            ? { ...cell, element: replacement }
            : replacement;
        });
        return mapped.every((cell, position) => cell === row[position])
          ? row
          : mapped;
      });
      return {
        ...element,
        columns: mappedColumns.every((column, i) => column === columns[i])
          ? columns
          : mappedColumns,
        rows: mappedRows.every((row, i) => row === rows[i]) ? rows : mappedRows,
      };
    },
  };
}

type RenderedCell<Element> = {
  element: Element | null;
  column: number;
  colSpan: number;
  rowSpan: number;
};

function validSpan(size: number, limit: number, remaining: number) {
  return (
    Number.isSafeInteger(size) &&
    size >= 1 &&
    size <= Math.min(limit, remaining)
  );
}

function reserveColumns(
  occupiedUntil: number[],
  column: number,
  colSpan: number,
  rowIndex: number,
  rowSpan: number,
) {
  for (let covered = column; covered < column + colSpan; covered++) {
    if (occupiedUntil[covered] > rowIndex) return false;
    occupiedUntil[covered] = rowIndex + rowSpan;
  }
  return true;
}

function resolveRow<Element extends LayoutElement>(
  row: Cell<Element>[],
  rowIndex: number,
  rowCount: number,
  occupiedUntil: number[],
) {
  const cells: RenderedCell<Element>[] = [];
  for (const [column, cell] of row.entries()) {
    if (occupiedUntil[column] > rowIndex) {
      if (cell !== null) return;
      continue;
    }

    const span = isSpanningCell(cell) ? cell : undefined;
    const { colSpan = 1, rowSpan = 1 } = span ?? {};
    if (
      !validSpan(colSpan, 1000, row.length - column) ||
      !validSpan(rowSpan, 65534, rowCount - rowIndex) ||
      !reserveColumns(occupiedUntil, column, colSpan, rowIndex, rowSpan)
    )
      return;
    cells.push({ element: cellElement(cell), column, colSpan, rowSpan });
  }
  return cells;
}

/** Validate a rectangular lattice and return only origin cells and uncovered empty cells. */
export function resolveTableLayout<Element extends LayoutElement>(
  element: Element,
) {
  const table = authoredTable(element);
  if (!table) return;
  const { columns, rows } = table;
  const occupiedUntil = columns.map(() => 0);
  const rendered: RenderedCell<Element>[][] = [];

  for (const [rowIndex, row] of rows.entries()) {
    const cells = resolveRow(row, rowIndex, rows.length, occupiedUntil);
    if (!cells) return;
    rendered.push(cells);
  }
  return { columns, rows: rendered };
}
