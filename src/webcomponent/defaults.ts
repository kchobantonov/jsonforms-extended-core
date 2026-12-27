import cloneDeepWith from 'lodash/cloneDeepWith.js';
import isPlainObject from 'lodash/isPlainObject.js';

export interface ElementRegistrationOptions<Defaults, RegistryEntry> {
  defaults?: Partial<Defaults>;
  configureRenderers?: (
    builtIns: readonly Readonly<RegistryEntry>[],
  ) => readonly RegistryEntry[];
}

/** Copy JSON-like state and retain opaque service and capability identities. */
export function cloneElementDefaults<T>(value: T): T {
  return cloneDeepWith(value, (item) =>
    item !== null &&
    typeof item === 'object' &&
    !Array.isArray(item) &&
    !isPlainObject(item)
      ? item
      : undefined,
  );
}

export function registrationRegistry<Entry>(
  builtIns: readonly Entry[],
): readonly Readonly<Entry>[] {
  return Object.freeze(builtIns.map((entry) => Object.freeze({ ...entry })));
}
