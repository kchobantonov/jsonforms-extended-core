export type DataSchemaDialect = 'draft-07' | 'draft-2020-12';

const draft2020 = 'https://json-schema.org/draft/2020-12/schema';

function property(object: unknown, key: string): unknown {
  return object !== null && typeof object === 'object'
    ? (object as Record<string, unknown>)[key]
    : undefined;
}

/**
 * Choose the built-in validator family. Explicit declarations supersede the
 * form's default. Pass the original schema to the validator so unsupported
 * declarations still produce its normal schema diagnostic.
 */
export function resolveSchemaDialect(
  schema: unknown,
  config: unknown,
): DataSchemaDialect {
  const declared = property(schema, '$schema');
  const fallback = property(
    property(config, 'jsonformsExtended'),
    'defaultSchemaDialect',
  );
  const uri = declared === undefined ? fallback : declared;
  return uri === draft2020 || uri === draft2020 + '#'
    ? 'draft-2020-12'
    : 'draft-07';
}

/** Validate an explicit declaration against the selected host validator. */
export function unsupportedDataSchemaDialect(
  schema: unknown,
  hasMetaSchema: (uri: string) => boolean,
) {
  const declared = property(schema, '$schema');
  if (declared === undefined) return;
  try {
    if (typeof declared === 'string' && declared && hasMetaSchema(declared))
      return;
  } catch {
    // Validators may reject malformed meta-schema identifiers during lookup.
  }
  return {
    code: 'dialect.unsupported',
    message: 'This form uses an unsupported JSON Schema dialect.',
    details: { dialect: declared },
  } as const;
}
