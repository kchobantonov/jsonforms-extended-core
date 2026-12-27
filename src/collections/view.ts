import type {
  CollectionActions,
  CollectionBrowser,
  CollectionSnapshot,
} from './browse.js';

type ScopedControl = {
  readonly type: string;
  readonly scope: string;
  readonly label?: unknown;
  readonly options?: Readonly<Record<string, unknown>>;
};

/** Choose a private page property without overwriting a root reference target. */
export function collectionPageProperty(
  properties?: Readonly<Record<string, unknown>>,
) {
  let property = '__remoteRows';
  while (properties && Object.hasOwn(properties, property)) property += '_';
  return property;
}

/** Build an isolated schema that keeps the original root's local reference targets. */
export function collectionPageSchema<T extends object>(
  root: { readonly properties?: Readonly<Record<string, T>> },
  property: string,
  item: T | undefined,
) {
  return {
    ...root,
    $ref: undefined,
    type: 'object' as const,
    properties: {
      ...root.properties,
      [property]: { type: 'array' as const, items: item },
    },
  };
}

/** Dispatch the ordinary renderer for the projected page, without local writes or paging. */
export function collectionPageControl<T extends ScopedControl>(
  control: T,
  property: string,
  label: T['label'],
) {
  const { dataSource: _source, ...local } = control.options ?? {};
  return {
    ...control,
    label: control.label ?? label,
    rule: undefined,
    scope: '#/properties/' + property,
    options: {
      ...local,
      pagination: false,
      disableAdd: true,
      disableRemove: true,
      showSortButtons: false,
    },
  };
}

/** Resolve the last successful page for display during loading or retry. */
export function visibleCollectionPage(
  snapshot: CollectionSnapshot | undefined,
) {
  return snapshot?.status === 'ready' ? snapshot : snapshot?.previous;
}

/** Only copy requested own fields, including literal keys containing dots or slashes. */
export function collectionPageData(
  property: string,
  page: ReturnType<typeof visibleCollectionPage>,
  fields: readonly string[],
) {
  if (!page) return;
  return {
    [property]: page.result.rows.map(({ data }) =>
      Object.fromEntries(
        fields
          .filter((field) => Object.hasOwn(data, field))
          .map((field) => [field, data[field]]),
      ),
    ),
  };
}

/** Build navigation and host actions for the visible page. Retired actions cannot target new rows. */
export function collectionPageView(
  snapshot: CollectionSnapshot | undefined,
  browser: CollectionBrowser | undefined,
  size: number,
  actions?: CollectionActions,
  disableAdd = false,
) {
  const page = visibleCollectionPage(snapshot);
  if (!page) return;
  const { total, hasNext, rows } = page.result;
  const current = page.page + 1;
  const pending = snapshot?.status !== 'ready';
  return {
    current,
    size,
    total,
    pages:
      total === undefined ? undefined : Math.max(1, Math.ceil(total / size)),
    pending,
    hasNext,
    previous: () => browser?.previous(),
    next: () => browser?.next(),
    add:
      actions?.add && !disableAdd
        ? () => {
            if (browser?.isCurrent(page)) actions.add?.(browser.refresh);
          }
        : undefined,
    edit: actions?.edit
      ? (index: number) => {
          const row = rows[index];
          if (row && browser?.isCurrent(page))
            actions.edit?.(row.id, browser.refresh);
        }
      : undefined,
  };
}
