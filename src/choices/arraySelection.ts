export interface ArrayChoice {
  value: unknown;
  label: string;
}

interface ChoiceSchema {
  readonly type?: string | readonly string[];
  readonly enum?: readonly unknown[];
  readonly const?: unknown;
  readonly title?: string;
  readonly oneOf?: readonly (ChoiceSchema | boolean)[];
  readonly items?: unknown;
  readonly $ref?: string;
  readonly uniqueItems?: boolean;
}

interface ChoiceElement {
  readonly type: string;
  readonly scope?: string;
  readonly options?: { variant?: unknown };
}

export type ArrayChoiceTester<Schema> = (
  element: ChoiceElement,
  schema: Schema,
  context?: { rootSchema: Schema },
) => boolean;

/** A finite array-choice presentation currently supports strings. */
export function arrayChoicesOf(
  schema: ChoiceSchema | undefined,
): ArrayChoice[] | undefined {
  if (Array.isArray(schema?.enum)) {
    return schema.enum.every((value) => typeof value === 'string')
      ? schema.enum.map((value) => ({ value, label: String(value) }))
      : undefined;
  }
  const branches = schema?.oneOf;
  if (!Array.isArray(branches) || !branches.length) return undefined;
  if (
    !branches.every(
      (branch): branch is ChoiceSchema & { const: string } =>
        typeof branch?.const === 'string',
    )
  )
    return undefined;
  return branches.map((branch) => ({
    value: branch.const,
    label: branch.title ?? String(branch.const),
  }));
}

export function hasStringItems(schema: ChoiceSchema | undefined): boolean {
  const type = schema?.type;
  return (
    type === 'string' ||
    (Array.isArray(type) && type.length === 1 && type[0] === 'string')
  );
}

/** Delegate the adapter's existing schema and reference resolution. */
export function createArrayChoiceSchemaPolicy<Schema extends ChoiceSchema>(
  resolve: (schema: Schema, scope: string, root: Schema) => Schema | undefined,
) {
  function resolveItemSchema(
    schema: Schema | undefined,
    rootSchema: Schema,
  ): Schema | undefined {
    const items = schema?.items;
    if (!items || typeof items !== 'object' || Array.isArray(items))
      return undefined;
    const child = items as Schema;
    return child.$ref
      ? (resolve(rootSchema, child.$ref, rootSchema) ?? child)
      : child;
  }

  function arraySchemaAt(
    element: ChoiceElement,
    schema: Schema,
    root: Schema,
  ): Schema | undefined {
    if (!element.scope) return schema;
    try {
      return resolve(schema, element.scope, root) ?? schema;
    } catch {
      return undefined;
    }
  }

  function supportsArrayChoice(
    element: ChoiceElement,
    schema: Schema,
    root: Schema,
    variant: 'chips' | 'multi-select',
  ) {
    if (element.type !== 'Control' || element.options?.variant !== variant)
      return false;
    const scoped = arraySchemaAt(element, schema, root);
    if (scoped?.type !== 'array' || Array.isArray(scoped.items)) return false;
    if (variant === 'multi-select' && scoped.uniqueItems !== true) return false;
    const items = resolveItemSchema(scoped, root);
    return (
      (variant === 'chips' && hasStringItems(items)) ||
      arrayChoicesOf(items) !== undefined
    );
  }

  function arrayChoiceTester(
    variant: 'chips' | 'multi-select',
  ): ArrayChoiceTester<Schema> {
    return (
      element: ChoiceElement,
      schema: Schema,
      context?: { rootSchema: Schema },
    ) =>
      supportsArrayChoice(
        element,
        schema,
        context?.rootSchema ?? schema,
        variant,
      );
  }

  return {
    arrayChoiceTester,
    resolveItemSchema,
    supportsArrayChoice,
    isMultiSelectControl: arrayChoiceTester('multi-select'),
    isChipsControl: arrayChoiceTester('chips'),
  };
}
