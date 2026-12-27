import isEqual from 'lodash/isEqual.js';

interface BranchSchema {
  type?: unknown;
  properties?: object;
  oneOf?: readonly BranchSchema[];
}

/** The names the enclosing schema declares itself, outside any branch. */
export const enclosingPropertyNames = (
  schema: BranchSchema | undefined,
): string[] => Object.keys(schema?.properties ?? {});

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function constantValue(
  branch: BranchSchema,
  key: string,
): { value: unknown } | undefined {
  const entries = branch.properties ?? {};
  if (!Object.hasOwn(entries, key)) return undefined;
  const property = Reflect.get(entries, key);
  if (
    !property ||
    typeof property !== 'object' ||
    !Object.hasOwn(property, 'const')
  )
    return undefined;
  const value = property.const;
  return value === null || typeof value !== 'object' ? { value } : undefined;
}

function isFixedDiscriminator(
  branches: readonly BranchSchema[] | undefined,
  key: string,
  value: unknown,
): boolean {
  if (!branches || branches.length < 2) return false;
  const constants = branches.map((branch) => constantValue(branch, key));
  if (constants.some((entry) => entry === undefined)) return false;
  return (
    new Set(constants.map((entry) => JSON.stringify(entry?.value))).size ===
      constants.length &&
    constants.some((entry) => isEqual(entry?.value, value))
  );
}

/**
 * The part of the current value a branch change would discard.
 *
 * This is what the confirmation policy has to weigh, not the whole value:
 * section 14 says to "evaluate the data actually discarded, excluding
 * enclosing properties preserved during a branch change". Without that, a
 * `complex` policy prompts about `{name: "Alex"}` even though `name` survives
 * the switch untouched and nothing is lost.
 */
export const discardedByBranchChange = (
  data: unknown,
  schema: BranchSchema | undefined,
  excludeDiscriminator = false,
): unknown => {
  if (!isPlainObject(data)) {
    return data;
  }
  const preserved = new Set(enclosingPropertyNames(schema));
  const discarded: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (preserved.has(key)) continue;
    if (excludeDiscriminator && isFixedDiscriminator(schema?.oneOf, key, value))
      continue;
    Object.defineProperty(discarded, key, {
      value,
      enumerable: true,
      configurable: true,
      writable: true,
    });
  }
  return discarded;
};

/**
 * The value to commit when a branch change is performed.
 *
 * `defaults` is the branch's generated initial value. Preservation only
 * applies where it means something - both sides have to be objects for there
 * to be named properties to carry across - so a combinator of scalars simply
 * takes the generated default.
 */
export const branchChangeData = (
  data: unknown,
  defaults: unknown,
  schema: BranchSchema | undefined,
): unknown => {
  const names = enclosingPropertyNames(schema);
  if (names.length === 0 || !isPlainObject(data)) {
    return defaults;
  }
  const preserved: Record<string, unknown> = {};
  for (const name of names) {
    // Only values that actually exist are preserved; an absent enclosing
    // property must not be materialised as `undefined` by the switch.
    if (Object.prototype.hasOwnProperty.call(data, name)) {
      Object.defineProperty(preserved, name, {
        value: data[name],
        enumerable: true,
        configurable: true,
        writable: true,
      });
    }
  }
  if (Object.keys(preserved).length === 0) {
    return defaults;
  }
  if (!isPlainObject(defaults)) {
    /*
      Clearing the selection, or a branch whose default is not an object. The
      enclosing properties are not part of any branch, so they survive - losing
      them here would be the same data loss the rule exists to prevent.
    */
    return defaults === undefined ? preserved : defaults;
  }
  // Preserved values take precedence over the generated defaults.
  return { ...defaults, ...preserved };
};

/** An object-only array slot remains an editable object when its choice is cleared. */
export const clearedBranchValue = (
  arrayItem: boolean,
  branches: BranchSchema[],
): Record<string, unknown> | undefined =>
  arrayItem &&
  branches.length > 0 &&
  branches.every((branch) => branch.type === 'object')
    ? {}
    : undefined;

/** Derive the initial view until the user chooses; discard out-of-range view indexes. */
export const compositionViewIndex = (
  chosen: number | undefined,
  fitting: number | undefined,
  count: number,
): number => {
  const valid = (value: number | undefined): value is number =>
    value !== undefined &&
    Number.isInteger(value) &&
    value >= 0 &&
    value < count;
  return valid(chosen) ? chosen : valid(fitting) ? fitting : 0;
};

/** A missing value, or an empty object without an applicable branch, clears selection. */
export const isUnselectedBranchValue = (
  data: unknown,
  fittingIndex: number | null | undefined,
): boolean =>
  data === undefined ||
  (isPlainObject(data) &&
    Object.keys(data).length === 0 &&
    (fittingIndex == null || fittingIndex < 0));
