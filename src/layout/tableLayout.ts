import type { LayoutElement } from './context.js';
import type { Dimension } from './sizingTypes.js';

type SpanningCell<Element> = {
  element: Element | null;
  colSpan?: number;
  rowSpan?: number;
};

type Cell<Element> = Element | SpanningCell<Element> | null;
type TableColumn<Element> = {
  header?: Element | null;
  rowHeader?: boolean;
  width?: Dimension;
  align?: 'start' | 'center' | 'end';
};
type TableLayout<Element> = {
  caption?: Element | null;
  columns: number | TableColumn<Element>[];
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
  const child = isSpanningCell(cell) ? cell.element : cell;
  return isElement(child) ? child : null;
}

function cellSpan<Element extends LayoutElement>(cell: Cell<Element>) {
  if (isSpanningCell(cell)) {
    const { colSpan = 1, rowSpan = 1 } = cell;
    return { colSpan, rowSpan };
  }
  const layout = cell?.options?.layout as
    | { colSpan?: number; rowSpan?: number }
    | undefined;
  const { colSpan = 1, rowSpan = 1 } = layout ?? {};
  return { colSpan, rowSpan };
}

function authoredTable<Element extends LayoutElement>(element: Element) {
  if (element.type !== 'TableLayout') return;
  const table = element as Element & TableLayout<Element>;
  const { caption, columns, rows } = table;
  const columnCount = Array.isArray(columns) ? columns.length : columns;
  if (
    !Number.isSafeInteger(columnCount) ||
    columnCount < 1 ||
    !Array.isArray(rows) ||
    (caption != null && !isElement(caption))
  )
    return;
  const definitions = Array.isArray(columns) ? columns : [];
  if (
    definitions.some(
      (column) =>
        !column ||
        typeof column !== 'object' ||
        Array.isArray(column) ||
        (column.header != null && !isElement(column.header)),
    )
  )
    return;
  return {
    caption: isElement(caption) ? caption : undefined,
    columns: definitions,
    columnCount,
    rows,
  };
}

/** Enumerate authored children in header order, then row order. Keep empty positions on replacement. */
export function tableLayoutStructure<Element extends LayoutElement>(
  element: Element,
) {
  if (element.type !== 'TableLayout') return;
  const authored = element as Element & TableLayout<Element>;
  const caption = isElement(authored.caption) ? authored.caption : undefined;
  const columns = Array.isArray(authored.columns) ? authored.columns : [];
  const rows = Array.isArray(authored.rows) ? authored.rows : [];
  const children: Element[] = [
    ...(caption ? [caption] : []),
    ...columns
      .map((column) => column?.header)
      .filter((header): header is Element => isElement(header)),
  ];
  for (const row of rows) {
    if (!Array.isArray(row)) continue;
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
      const mappedCaption = caption ? (next[index++] ?? null) : undefined;
      const mappedColumns = columns.map((column) => {
        if (!isElement(column?.header)) return column;
        const header = next[index++] ?? null;
        return header === column.header ? column : { ...column, header };
      });
      const mappedRows = rows.map((row) => {
        if (!Array.isArray(row)) return row;
        const mapped = row.map((cell) => {
          const child = cellElement(cell);
          if (!child) return cell;
          const replacement = next[index++] ?? null;
          if (replacement === child) return cell;
          if (isSpanningCell(cell)) return { ...cell, element: replacement };
          const { colSpan, rowSpan } = cellSpan(cell);
          return replacement === null && (colSpan !== 1 || rowSpan !== 1)
            ? { element: null, colSpan, rowSpan }
            : replacement;
        });
        return mapped.every((cell, position) => cell === row[position])
          ? row
          : mapped;
      });
      return {
        ...element,
        ...(caption && mappedCaption !== caption
          ? { caption: mappedCaption }
          : {}),
        ...(mappedColumns.some((column, i) => column !== columns[i])
          ? { columns: mappedColumns }
          : {}),
        ...(mappedRows.some((row, i) => row !== rows[i])
          ? { rows: mappedRows }
          : {}),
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

    if (
      cell !== null &&
      !cellElement(cell) &&
      !(isSpanningCell(cell) && cell.element === null)
    ) {
      return;
    }
    const { colSpan, rowSpan } = cellSpan(cell);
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
  const { caption, columns, columnCount, rows } = table;
  if (rows.some((row) => !Array.isArray(row) || row.length !== columnCount))
    return;
  const occupiedUntil = rows[0]?.map(() => 0) ?? [];
  const rendered: RenderedCell<Element>[][] = [];

  for (const [rowIndex, row] of rows.entries()) {
    const cells = resolveRow(row, rowIndex, rows.length, occupiedUntil);
    if (!cells) return;
    rendered.push(cells);
  }
  return { caption, columns, rows: rendered };
}

/** Recover valid authored header and body occurrences without table geometry. */
export function recoverTableLayoutChildren<Element extends LayoutElement>(
  element: Element,
): readonly Element[] {
  return tableLayoutStructure(element)?.children ?? [];
}
