interface PropertyPresentationSchema {
  type?: unknown;
  title?: string;
  additionalProperties?: unknown;
  items?: unknown;
}

/** Supply the property title and editable defaults for an isolated value. */
export function propertyPresentationSchema<
  Schema extends PropertyPresentationSchema,
>(schema: Schema, title: string): Schema {
  const presentation = { ...schema, title };
  if (schema.type === 'object')
    presentation.additionalProperties = schema.additionalProperties ?? true;
  else if (schema.type === 'array') presentation.items = schema.items ?? {};
  return presentation;
}
