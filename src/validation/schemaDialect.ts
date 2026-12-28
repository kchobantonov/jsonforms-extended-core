export type DataSchemaDialect = 'draft-07' | 'draft-2020-12';

const draft07 = 'http://json-schema.org/draft-07/schema';
const draft2020 = 'https://json-schema.org/draft/2020-12/schema';

function property(object: unknown, key: string): unknown {
  return object !== null && typeof object === 'object'
    ? (object as Record<string, unknown>)[key]
    : undefined;
}

/**
 * Choose the built-in validator family. Explicit declarations supersede the
 * form's default. An unsupported explicit declaration selects the latest
 * built-in family; resolveDataSchemaForValidation projects its effective URI.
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
  if (declared !== undefined)
    return declared === draft07 || declared === draft07 + '#'
      ? 'draft-07'
      : 'draft-2020-12';
  return fallback === draft2020 || fallback === draft2020 + '#'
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

/** Select a supported validation dialect without changing the authored document. */
export function resolveDataSchemaForValidation<Schema>(
  schema: Schema,
  hasMetaSchema: (uri: string) => boolean,
) {
  const unavailable = unsupportedDataSchemaDialect(schema, hasMetaSchema);
  if (!unavailable || !schema || typeof schema !== 'object')
    return { schema, diagnostic: undefined };
  const effectiveDialect = [
    draft2020,
    'https://json-schema.org/draft/2019-09/schema',
    draft07 + '#',
  ].find((uri) => {
    try {
      return hasMetaSchema(uri);
    } catch {
      return false;
    }
  });
  const { $schema: _declared, ...body } = schema as Record<string, unknown>;
  return {
    schema: (effectiveDialect
      ? { ...body, $schema: effectiveDialect }
      : body) as Schema,
    diagnostic: {
      ...unavailable,
      message:
        'The declared JSON Schema dialect is unsupported; using the validator fallback.',
      details: { ...unavailable.details, effectiveDialect },
    },
  };
}
