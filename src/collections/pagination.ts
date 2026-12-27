export type PaginationOption =
  | boolean
  | { pageSize?: number; pageSizeOptions?: number[] };
export type CollectionKind =
  | 'array'
  | 'additionalProperties'
  | 'additionalItems';

/** Find the first new logical member of a collection after it grows. */
export function firstAddedCollectionIndex(
  previous: readonly (string | number)[],
  current: readonly (string | number)[],
): number {
  const oldKeys = new Set(previous);
  return current.findIndex((key) => !oldKeys.has(key));
}

const record = (value: unknown): Readonly<Record<string, unknown>> =>
  value !== null && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : {};

function isPageSize(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

/** Resolve the complete local or form-wide option without mixing their page sizes. */
export function resolvePagination(
  local: unknown,
  config: unknown,
  kind: CollectionKind,
  defaultEnabled = true,
) {
  const option =
    local ??
    record(record(record(config).jsonformsExtended)[kind]).pagination ??
    defaultEnabled;
  const settings = record(option);
  const size = isPageSize(settings.pageSize) ? settings.pageSize : 5;
  const candidates = Array.isArray(settings.pageSizeOptions)
    ? settings.pageSizeOptions.filter(isPageSize)
    : [5, 10, 25, 50];
  const choices = [...new Set([...candidates, size])].sort((a, b) => a - b);
  return { enabled: option !== false, size, choices };
}
