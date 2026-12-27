import type { ResourceTarget } from './types.js';

interface ResourceChoice {
  value: string;
  label: string;
}
function isChoice(value: unknown): value is ResourceChoice {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return (
    Object.keys(item).length === 2 &&
    typeof item.value === 'string' &&
    typeof item.label === 'string'
  );
}
export function validResourceChoices(
  value: unknown,
): value is ResourceChoice[] {
  return (
    Array.isArray(value) &&
    value.every(isChoice) &&
    new Set(value.map((item) => item.value)).size === value.length
  );
}
function validError(value: unknown): boolean {
  if (value === null) return true;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const error = value as Record<string, unknown>;
  return (
    typeof error.message === 'string' &&
    (error.code === undefined || typeof error.code === 'string') &&
    Object.keys(error).every((key) => key === 'message' || key === 'code')
  );
}
/** Optional local choice-picker contract; register the component by static scope in the host. */
export const resourceChoiceTargets: readonly ResourceTarget[] = [
  { path: ['options', 'items'], validate: validResourceChoices },
  {
    path: ['options', 'loading'],
    validate: (value) => typeof value === 'boolean',
  },
  { path: ['options', 'error'], validate: validError },
];

export const resourceInteractionChoiceTargets: readonly ResourceTarget[] = [
  ...resourceChoiceTargets,
  {
    path: ['options', 'hasMore'],
    validate: (value) => typeof value === 'boolean',
  },
  {
    path: ['options', 'isLoadingMore'],
    validate: (value) => typeof value === 'boolean',
  },
  {
    path: ['options', 'total'],
    validate: (value) =>
      value === null ||
      (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0),
  },
];
