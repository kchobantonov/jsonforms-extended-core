interface ContentAnnotatedSchema {
  type?: unknown;
  contentMediaType?: unknown;
  contentEncoding?: unknown;
  contentSchema?: unknown;
}

export function isJsonContentString(
  schema: ContentAnnotatedSchema | undefined,
): boolean {
  return (
    schema?.type === 'string' &&
    schema.contentMediaType === 'application/json' &&
    schema.contentEncoding === undefined
  );
}

export function getJsonContentSchema<Schema extends ContentAnnotatedSchema>(
  schema: Schema | undefined,
): Schema | boolean | undefined {
  if (!schema || !isJsonContentString(schema)) return undefined;
  const content = schema.contentSchema;
  return typeof content === 'boolean' ||
    (content !== null && typeof content === 'object' && !Array.isArray(content))
    ? (content as Schema | boolean)
    : undefined;
}

export function createEditorLanguageResolver(
  read: (data: unknown, path: string) => unknown,
) {
  return (
    options: Record<string, unknown> | undefined,
    data: unknown,
    schema?: ContentAnnotatedSchema,
  ): string => {
    const path = options?.[':language'];
    const resolved = typeof path === 'string' ? read(data, path) : undefined;
    if (typeof resolved === 'string' && resolved) return resolved;
    const language = options?.language;
    if (typeof language === 'string' && language) return language;
    return options?.format === 'code' &&
      language === undefined &&
      path === undefined &&
      isJsonContentString(schema)
      ? 'json'
      : 'plaintext';
  };
}
