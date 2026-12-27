interface GridRowViewport {
  paginationGetPageSize(): number;
  paginationGoToPage(page: number): void;
  ensureIndexVisible(index: number): void;
}

/** Navigate using the displayed index. Filtered rows have no viewport position. */
export function revealGridRow(
  viewport: GridRowViewport,
  index: number | null | undefined,
  paginated = true,
): void {
  if (index == null) return;
  if (paginated)
    viewport.paginationGoToPage(
      Math.floor(index / viewport.paginationGetPageSize()),
    );
  viewport.ensureIndexVisible(index);
}
