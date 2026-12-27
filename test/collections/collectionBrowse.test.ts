import { expect, it, vi } from 'vite-plus/test';
import {
  collectionProjection,
  collectionPageControl,
  collectionPageData,
  collectionPageProperty,
  collectionPageSchema,
  collectionPageSize,
  collectionPageView,
  createCollectionBrowser,
  resolveCollectionProvider,
  type CollectionPage,
  type CollectionRequest,
} from '../../src/index.js';

it('requests bounded projections and retries the failed page', async () => {
  const provider = vi
    .fn()
    .mockResolvedValueOnce({
      rows: [{ id: '1', data: { name: 'A' } }],
      hasNext: true,
    })
    .mockRejectedValueOnce(new Error('private message'))
    .mockResolvedValueOnce({ rows: [], hasNext: false });
  const publish = vi.fn();
  const browser = createCollectionBrowser(
    provider,
    { pageSize: 2, fields: ['name', 'name'] },
    publish,
  );
  await vi.waitFor(() =>
    expect(publish).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 'ready', page: 0 }),
    ),
  );
  const firstPage = publish.mock.lastCall?.[0];
  browser.next();
  expect(publish).toHaveBeenLastCalledWith({
    status: 'loading',
    page: 1,
    previous: firstPage,
  });
  browser.next();
  await vi.waitFor(() =>
    expect(publish).toHaveBeenLastCalledWith({
      status: 'error',
      page: 1,
      previous: firstPage,
    }),
  );
  browser.retry();
  await vi.waitFor(() =>
    expect(publish).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 'ready', page: 1 }),
    ),
  );
  browser.next();
  expect(provider.mock.calls.map(([request]) => request.page)).toEqual([
    0, 1, 1,
  ]);
  expect(provider.mock.calls[0]?.[0]).toMatchObject({
    pageSize: 2,
    fields: ['name'],
  });
  browser.dispose();
});

it('refreshes the active page after a host operation and ignores refresh after disposal', async () => {
  const provider = vi.fn((_request: CollectionRequest) =>
    Promise.resolve({ rows: [], hasNext: true }),
  );
  const publish = vi.fn();
  const browser = createCollectionBrowser(provider, { fields: [] }, publish);
  await vi.waitFor(() =>
    expect(publish.mock.lastCall?.[0].status).toBe('ready'),
  );
  browser.next();
  await vi.waitFor(() =>
    expect(publish.mock.lastCall?.[0]).toMatchObject({
      status: 'ready',
      page: 1,
    }),
  );
  browser.refresh();
  expect(publish.mock.lastCall?.[0]).toMatchObject({
    status: 'loading',
    page: 1,
    previous: { status: 'ready', page: 1 },
  });
  browser.dispose();
  browser.refresh();
  expect(provider.mock.calls.map(([request]) => request.page)).toEqual([
    0, 1, 1,
  ]);
});

it('ignores a provider that completes after disposal', async () => {
  let complete!: (page: CollectionPage) => void;
  const pending = new Promise<CollectionPage>((resolve) => {
    complete = resolve;
  });
  const provider = vi.fn((_request: CollectionRequest) => pending);
  const publish = vi.fn();
  const browser = createCollectionBrowser(provider, { fields: [] }, publish);
  browser.dispose();
  expect(provider.mock.calls[0]?.[0].signal.aborted).toBe(true);
  complete({ rows: [], hasNext: false });
  await pending;
  expect(publish.mock.calls).toEqual([[{ status: 'loading', page: 0 }]]);
});

it('rejects duplicate identities and inherited source registrations', async () => {
  const provider = async () => ({
    rows: [
      { id: '1', data: {} },
      { id: '1', data: {} },
    ],
    hasNext: false,
  });
  expect(
    resolveCollectionProvider({ companies: provider }, { source: 'companies' }),
  ).toBe(provider);
  expect(
    resolveCollectionProvider(
      Object.create({ companies: provider }),
      'companies',
    ),
  ).toBeUndefined();
  const publish = vi.fn();
  createCollectionBrowser(provider, { fields: [] }, publish);
  await vi.waitFor(() =>
    expect(publish).toHaveBeenLastCalledWith({ status: 'error', page: 0 }),
  );
});

it('projects declared columns in order and uses schema fields for layouts without columns', () => {
  const properties = { firstName: {}, lastName: {}, birthDate: {} };
  expect(collectionProjection(undefined, properties)).toEqual([
    'firstName',
    'lastName',
    'birthDate',
  ]);
  expect(
    collectionProjection(
      [
        { field: 'lastName' },
        { field: 'unknown' },
        { field: 'lastName' },
        { field: 'firstName' },
      ],
      properties,
    ),
  ).toEqual(['lastName', 'firstName']);
  expect(collectionProjection([], properties)).toEqual([]);
});

it('keeps local references while isolating page schema and literal fields', () => {
  const properties = { __remoteRows: {}, 'a.b': {}, name: {} };
  const root = {
    $ref: '#/definitions/item',
    definitions: { item: {} },
    properties,
  };
  const property = collectionPageProperty(properties);
  expect(property).toBe('__remoteRows_');
  expect(
    collectionPageSchema(root, property, { type: 'object' }),
  ).toMatchObject({
    $ref: undefined,
    definitions: root.definitions,
    properties: {
      ...properties,
      [property]: { type: 'array', items: { type: 'object' } },
    },
  });
  expect(
    collectionPageControl(
      {
        type: 'Control',
        scope: '#',
        options: { dataSource: 'companies', table: true },
      },
      property,
      'Companies',
    ),
  ).toMatchObject({
    scope: '#/properties/__remoteRows_',
    label: 'Companies',
    options: {
      table: true,
      pagination: false,
      disableAdd: true,
      disableRemove: true,
    },
  });
  expect(
    collectionPageControl(
      { type: 'Control', scope: '#', options: { dataSource: 'companies' } },
      property,
      'Companies',
    ).options,
  ).not.toHaveProperty('dataSource');
  const result = {
    rows: [{ id: 'stable', data: { 'a.b': 1, name: 'A', private: 2 } }],
    hasNext: false,
  };
  expect(
    collectionPageData(property, { status: 'ready', page: 0, result }, ['a.b']),
  ).toEqual({
    [property]: [{ 'a.b': 1 }],
  });
  expect(collectionPageSize('20')).toBe(5);
  expect(collectionPageSize(1000)).toBe(100);
});

it('does not dispatch actions from a retired page or disposed browser', async () => {
  const provider = async ({ page }: CollectionRequest) => ({
    rows: [{ id: 'id-' + page, data: {} }],
    hasNext: page === 0,
  });
  const publish = vi.fn();
  const browser = createCollectionBrowser(provider, { fields: [] }, publish);
  const actions = { add: vi.fn(), edit: vi.fn() };
  await vi.waitFor(() =>
    expect(publish.mock.lastCall?.[0].status).toBe('ready'),
  );
  const first = collectionPageView(
    publish.mock.lastCall?.[0],
    browser,
    5,
    actions,
  );
  first?.edit?.(0);
  expect(actions.edit).toHaveBeenCalledWith('id-0', browser.refresh);
  first?.next();
  first?.edit?.(0);
  first?.add?.();
  await vi.waitFor(() =>
    expect(publish.mock.lastCall?.[0]).toMatchObject({
      status: 'ready',
      page: 1,
    }),
  );
  expect(actions.edit).toHaveBeenCalledTimes(1);
  expect(actions.add).not.toHaveBeenCalled();
  const second = collectionPageView(
    publish.mock.lastCall?.[0],
    browser,
    5,
    actions,
  );
  expect(second?.pages).toBeUndefined();
  second?.edit?.(0);
  expect(actions.edit).toHaveBeenLastCalledWith('id-1', browser.refresh);
  browser.dispose();
  second?.edit?.(0);
  expect(actions.edit).toHaveBeenCalledTimes(2);
});
