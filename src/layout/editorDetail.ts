interface EditorElement {
  type: string;
  options?: Record<string, unknown>;
}

export interface DetailControl extends EditorElement {
  scope: string;
}

type Fallback<Element> = string | (() => Element);

export type FindDetailSchema<Registry, Schema, Element, Control> = (
  registry: Registry,
  schema: Schema,
  schemaPath: string,
  path: string,
  fallback?: Fallback<Element>,
  control?: Control,
  rootSchema?: Schema,
) => Element;

/** Preserve the host's detail resolution and carry GENERATE through fallback dispatch. */
export function createEditorDetailResolver<
  Registry,
  Schema,
  Element extends EditorElement,
  Control extends DetailControl,
>(find: FindDetailSchema<Registry, Schema, Element, Control>) {
  const findDetailUISchema: FindDetailSchema<
    Registry,
    Schema,
    Element,
    Control
  > = (
    registry,
    schema,
    schemaPath,
    path,
    fallback = 'VerticalLayout',
    control,
    rootSchema,
  ) => {
    const detail = control?.options?.detail;
    const generate =
      typeof detail === 'string' && detail.toUpperCase() === 'GENERATE';
    const guardedFallback =
      typeof fallback === 'function'
        ? () => {
            const result = fallback();
            return generate && result.type === 'Control'
              ? {
                  ...result,
                  options: { ...result.options, detail: 'GENERATE' },
                }
              : result;
          }
        : fallback;
    return find(
      registry,
      schema,
      schemaPath,
      path,
      guardedFallback,
      control,
      rootSchema,
    );
  };

  function resolveEditorDetail(
    detail: unknown,
    registry: Registry,
    schema: Schema,
    schemaPath: string,
    path: string,
    rootSchema: Schema | undefined,
    fallback: Element,
  ): Element {
    if (detail === undefined) return fallback;
    return findDetailUISchema(
      registry,
      schema,
      schemaPath,
      path,
      () => fallback,
      {
        type: 'Control',
        scope: schemaPath,
        options: { detail },
      } as unknown as Control,
      rootSchema,
    );
  }

  return { findDetailUISchema, resolveEditorDetail };
}
