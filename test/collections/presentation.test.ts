import { expect, it } from 'vite-plus/test';
import {
  remoteCollectionPresentation,
  supportsRemoteCollectionPresentation,
} from '../../src/collections/presentation.js';

it('requires an explicit capability from the registry entry that wins dispatch', () => {
  const table = {
    rank: 5,
    ...remoteCollectionPresentation('automatic', 'table'),
  };
  const legacy = { rank: 6 };
  const equal = { rank: 5 };
  const unavailable = { ...table, rank: -1 };
  const grid = { rank: 9, ...remoteCollectionPresentation('ag-grid') };
  const list = { rank: 6, ...remoteCollectionPresentation('list-with-detail') };
  const rank = (entry: { rank: number }) => entry.rank;
  const explicit = (variant: string) => ({
    type: 'Control',
    options: { variant },
  });
  expect(
    supportsRemoteCollectionPresentation([table], rank, explicit('table')),
  ).toBe(true);
  expect(
    supportsRemoteCollectionPresentation(
      [table, legacy],
      rank,
      explicit('table'),
    ),
  ).toBe(false);
  expect(
    supportsRemoteCollectionPresentation(
      [table, equal],
      rank,
      explicit('table'),
    ),
  ).toBe(true);
  expect(
    supportsRemoteCollectionPresentation(
      [equal, table],
      rank,
      explicit('table'),
    ),
  ).toBe(false);
  expect(
    supportsRemoteCollectionPresentation(
      [unavailable],
      rank,
      explicit('table'),
    ),
  ).toBe(false);
  expect(
    supportsRemoteCollectionPresentation([table], rank, explicit('ag-grid')),
  ).toBe(false);
  expect(
    supportsRemoteCollectionPresentation(
      [table, grid],
      rank,
      explicit('ag-grid'),
    ),
  ).toBe(true);
  expect(
    supportsRemoteCollectionPresentation([table], rank, { type: 'Control' }),
  ).toBe(true);
  expect(
    supportsRemoteCollectionPresentation([list], rank, {
      type: 'ListWithDetail',
    }),
  ).toBe(true);
});
