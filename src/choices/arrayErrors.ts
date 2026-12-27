/** Attribute each direct item diagnostic to its displayed occurrence. */
export function arrayChoiceItemErrors<Error>(
  errors: readonly Error[],
  ownerPath: readonly string[],
  length: number,
  errorPath: (error: Error) => readonly string[],
): Error[][] {
  const result: Error[][] = Array.from({ length }, () => []);
  for (const error of errors) {
    const path = errorPath(error);
    const index = path[ownerPath.length];
    if (
      path.length !== ownerPath.length + 1 ||
      !ownerPath.every((part, position) => path[position] === part) ||
      !/^(0|[1-9]\d*)$/.test(index)
    )
      continue;
    result[Number(index)]?.push(error);
  }
  return result;
}

/** Bind a caller's path representation before attributing its item diagnostics. */
export function createArrayChoiceErrorProjector<Owner, Error>(
  ownerPath: (owner: Owner) => readonly string[],
  errorPath: (error: Error) => readonly string[],
) {
  return (errors: readonly Error[], owner: Owner, length: number): Error[][] =>
    arrayChoiceItemErrors(errors, ownerPath(owner), length, errorPath);
}
