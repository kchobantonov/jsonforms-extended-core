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
