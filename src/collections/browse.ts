export interface CollectionRequest {
  readonly page: number;
  readonly pageSize: number;
  readonly fields: readonly string[];
  readonly signal: AbortSignal;
}

export interface CollectionRow {
  readonly id: string;
  readonly data: Readonly<Record<string, unknown>>;
}

export interface CollectionPage {
  readonly rows: readonly CollectionRow[];
  readonly hasNext: boolean;
  readonly total?: number;
}

/** Host callbacks that open operation-specific forms for a registered collection. */
export interface CollectionActions {
  readonly add?: (refresh: () => void) => void;
  readonly edit?: (id: string, refresh: () => void) => void;
}

export type CollectionProvider = ((
  request: CollectionRequest,
) => Promise<CollectionPage>) & {
  readonly actions?: CollectionActions;
};
export type CollectionHost = Readonly<Record<string, CollectionProvider>>;

export interface ReadyCollectionSnapshot {
  readonly status: 'ready';
  readonly page: number;
  readonly result: CollectionPage;
}

export type CollectionSnapshot =
  | {
      readonly status: 'loading' | 'error';
      readonly page: number;
      readonly previous?: ReadyCollectionSnapshot;
    }
  | ReadyCollectionSnapshot;

export function resolveCollectionProvider(
  host: CollectionHost | undefined,
  declaration: unknown,
) {
  const source =
    typeof declaration === 'string'
      ? declaration
      : declaration &&
          typeof declaration === 'object' &&
          Object.hasOwn(declaration, 'source')
        ? (declaration as { source: unknown }).source
        : undefined;
  if (
    typeof source !== 'string' ||
    !source.trim() ||
    !host ||
    !Object.hasOwn(host, source)
  )
    return;
  const provider = host[source];
  return typeof provider === 'function' ? provider : undefined;
}

function validatePage(result: CollectionPage, pageSize: number) {
  if (
    !result ||
    !Array.isArray(result.rows) ||
    result.rows.length > pageSize ||
    typeof result.hasNext !== 'boolean' ||
    (result.total !== undefined &&
      (!Number.isSafeInteger(result.total) || result.total < 0))
  ) {
    throw new Error('Invalid collection page');
  }
  const ids = new Set<string>();
  for (const row of result.rows) {
    if (
      !row ||
      typeof row.id !== 'string' ||
      !row.id ||
      ids.has(row.id) ||
      !row.data ||
      typeof row.data !== 'object' ||
      Array.isArray(row.data)
    ) {
      throw new Error('Invalid collection row');
    }
    ids.add(row.id);
  }
}

/** Apply the portable default and the built-in request limit. */
export function collectionPageSize(size: unknown): number {
  return typeof size === 'number' && Number.isSafeInteger(size) && size > 0
    ? Math.min(size, 100)
    : 5;
}

export function createCollectionBrowser(
  provider: CollectionProvider,
  options: { readonly pageSize?: number; readonly fields: readonly string[] },
  publish: (snapshot: CollectionSnapshot) => void,
) {
  const pageSize = collectionPageSize(options.pageSize);
  const fields = Object.freeze([...new Set(options.fields)]);
  let active: AbortController | undefined;
  let disposed = false;
  let snapshot: CollectionSnapshot = { status: 'loading', page: 0 };
  let previous: ReadyCollectionSnapshot | undefined;

  function update(value: CollectionSnapshot) {
    snapshot = value;
    publish(value);
  }

  async function load(page: number) {
    active?.abort();
    const controller = new AbortController();
    active = controller;
    update({ status: 'loading', page, ...(previous ? { previous } : {}) });
    try {
      const result = await provider({
        page,
        pageSize,
        fields,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      validatePage(result, pageSize);
      previous = { status: 'ready', page, result };
      update(previous);
    } catch {
      if (!controller.signal.aborted)
        update({ status: 'error', page, ...(previous ? { previous } : {}) });
    }
  }

  void load(0);
  return {
    isCurrent(page: ReadyCollectionSnapshot) {
      return !disposed && snapshot === page;
    },
    next() {
      if (!disposed && snapshot.status === 'ready' && snapshot.result.hasNext) {
        void load(snapshot.page + 1);
      }
    },
    previous() {
      if (!disposed && snapshot.status === 'ready' && snapshot.page > 0) {
        void load(snapshot.page - 1);
      }
    },
    refresh() {
      if (!disposed) void load(snapshot.page);
    },
    retry() {
      if (!disposed && snapshot.status === 'error') void load(snapshot.page);
    },
    dispose() {
      disposed = true;
      active?.abort();
    },
  };
}

export type CollectionBrowser = ReturnType<typeof createCollectionBrowser>;

/** Resolve display fields without inspecting projected provider rows. */
export function collectionProjection(
  columns: unknown,
  itemProperties: Readonly<Record<string, unknown>>,
): string[] {
  if (!Array.isArray(columns)) return Object.keys(itemProperties);
  const fields = new Set<string>();
  for (const column of columns) {
    if (
      column &&
      typeof column === 'object' &&
      typeof column.field === 'string' &&
      Object.hasOwn(itemProperties, column.field)
    ) {
      fields.add(column.field);
    }
  }
  return [...fields];
}
