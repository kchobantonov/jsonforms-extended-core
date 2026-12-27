/** Read the value at a renderer's complete bound data path. */
export function dynamicCellValue(
  data: unknown,
  pathSegments: readonly string[],
): unknown {
  let value = data;
  for (const segment of pathSegments) {
    if (
      value === null ||
      typeof value !== 'object' ||
      !Object.hasOwn(value, segment)
    ) {
      return undefined;
    }
    value = (value as Record<string, unknown>)[segment];
  }
  return value;
}
