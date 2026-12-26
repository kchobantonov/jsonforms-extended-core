interface Diagnostic {
  readonly keyword: string;
  readonly instancePath: string;
  readonly params: Readonly<Record<string, unknown>>;
}

// Widen the two projected fields even for a diagnostic inferred from literal
// data. Keep the caller's own schema path, message and extension metadata.
type Projected<E extends Diagnostic> = Omit<E, 'instancePath' | 'params'> & {
  instancePath: string;
  params: Readonly<Record<string, unknown>>;
};

function parentParameter(
  keyword: string,
  additionalProperties: 'field' | 'container',
) {
  if (keyword === 'required' || keyword === 'dependencies')
    return 'missingProperty';
  if (keyword === 'additionalProperties' && additionalProperties === 'field')
    return 'additionalProperty';
  return undefined;
}

/**
 * Express one document diagnostic relative to an isolated editor root.
 * Both paths are encoded JSON Pointers. The caller owns indexing, placement
 * of additionalProperties messages and publication of the resulting list.
 */
export function projectValidationError<E extends Diagnostic>(
  error: E,
  pointer: string,
  additionalProperties: 'field' | 'container',
): Projected<E> | undefined {
  if (!pointer) return error;
  const path = error.instancePath;
  if (path === pointer || path?.startsWith(pointer + '/')) {
    return { ...error, instancePath: path.slice(pointer.length) };
  }
  const parameter = parentParameter(error.keyword, additionalProperties);
  if (!parameter) return undefined;
  const member = error.params?.[parameter];
  if (typeof member !== 'string') return undefined;
  const escaped = member.replaceAll('~', '~0').replaceAll('/', '~1');
  if (path + '/' + escaped !== pointer) return undefined;
  return {
    ...error,
    instancePath: '',
    params: { ...error.params, [parameter]: '' },
  };
}

export interface ValidationErrorLists<E> {
  errors?: E[];
  additionalErrors?: E[];
  validationMode?: string;
}

/** Apply validation visibility without hiding host feedback. */
export function displayableValidationErrors<E>({
  errors,
  additionalErrors,
  validationMode,
}: ValidationErrorLists<E>): [E[] | undefined, E[] | undefined] {
  return [
    validationMode === undefined || validationMode === 'ValidateAndShow'
      ? errors
      : undefined,
    additionalErrors,
  ];
}

/** Match exact JSON Pointer ancestors and retain each reported occurrence. */
export function selectValidationSummary<E>(
  lists: readonly (readonly E[] | undefined)[],
  boundPointers: readonly string[],
  targetPointer: (error: E) => string,
): E[] {
  return lists
    .flatMap((list) => list ?? [])
    .filter((error) => {
      const target = targetPointer(error);
      return boundPointers.some(
        (bound) =>
          bound === '' || target === bound || target.startsWith(bound + '/'),
      );
    });
}

export function appendValidationPointer(
  pointer: string,
  segments: readonly string[],
): string {
  return segments.reduce(
    (base, part) =>
      base + '/' + part.replaceAll('~', '~0').replaceAll('/', '~1'),
    pointer,
  );
}

/** Resolve a diagnostic's display target without converting literal keys to dotted paths. */
export function validationTargetPointer(
  error: Diagnostic & { propertyName?: unknown },
  {
    additionalProperties = 'field',
    propertyNames = 'field',
  }: {
    additionalProperties?: 'field' | 'container';
    propertyNames?: 'field' | 'container';
  } = {},
): string {
  const parameter = parentParameter(error.keyword, additionalProperties);
  const name =
    propertyNames === 'field' && typeof error.propertyName === 'string'
      ? error.propertyName
      : propertyNames === 'field' && error.keyword === 'propertyNames'
        ? error.params.propertyName
        : parameter && error.params?.[parameter];
  return typeof name === 'string'
    ? appendValidationPointer(error.instancePath, [name])
    : error.instancePath;
}
