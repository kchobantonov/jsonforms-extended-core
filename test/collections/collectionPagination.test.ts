import { expect, it } from 'vite-plus/test';
import {
  firstAddedCollectionIndex,
  resolvePagination,
} from '../../src/index.js';

const config = {
  jsonformsExtended: {
    array: { pagination: { pageSize: 8, pageSizeOptions: [2, 8] } },
  },
};

it('uses the whole winning pagination option and preserves an explicit false', () => {
  expect(resolvePagination(undefined, config, 'array')).toEqual({
    enabled: true,
    size: 8,
    choices: [2, 8],
  });
  expect(resolvePagination(false, config, 'array').enabled).toBe(false);
  expect(resolvePagination({ pageSize: 3 }, config, 'array')).toEqual({
    enabled: true,
    size: 3,
    choices: [3, 5, 10, 25, 50],
  });
  expect(
    resolvePagination(undefined, config, 'additionalItems', false).enabled,
  ).toBe(false);
});

it('ignores imported invalid page sizes and keeps the current size available', () => {
  expect(
    resolvePagination(
      { pageSize: 0, pageSizeOptions: [6, 6, '2', -1] },
      {},
      'array',
    ),
  ).toEqual({ enabled: true, size: 5, choices: [5, 6] });
  expect(
    resolvePagination({ pageSizeOptions: '5' }, null, 'array').choices,
  ).toEqual([5, 10, 25, 50]);
  expect(firstAddedCollectionIndex([1, '2'], [1, 2, '2'])).toBe(1);
  expect(firstAddedCollectionIndex([1, '2'], ['2', 1])).toBe(-1);
});
