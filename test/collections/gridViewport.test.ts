import { expect, it, vi } from 'vite-plus/test';
import { revealGridRow } from '../../src/collections/gridViewport.js';

it('reveals the displayed index after opening its page', () => {
  const calls: string[] = [];
  const viewport = {
    paginationGetPageSize: () => 5,
    paginationGoToPage: vi.fn((page) => calls.push('page ' + page)),
    ensureIndexVisible: vi.fn((index) => calls.push('index ' + index)),
  };
  revealGridRow(viewport, null);
  revealGridRow(viewport, 11);
  revealGridRow(viewport, 4, false);
  expect(calls).toEqual(['page 2', 'index 11', 'index 4']);
});
