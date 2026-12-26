/** Resolve authored JSON booleans from local options, host config and the default. */
export function resolveBooleanOption(
  localValue: unknown,
  hostValue: unknown,
  defaultValue: boolean,
): boolean {
  if (typeof localValue === 'boolean') return localValue;
  if (typeof hostValue === 'boolean') return hostValue;
  return defaultValue;
}
