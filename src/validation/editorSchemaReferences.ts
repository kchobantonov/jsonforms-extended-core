const schemaMaps = new Set([
  'properties',
  'patternProperties',
  'definitions',
  '$defs',
  'dependentSchemas',
  'dependencies',
]);
const schemaChildren = new Set([
  'items',
  'prefixItems',
  'additionalItems',
  'additionalProperties',
  'unevaluatedItems',
  'unevaluatedProperties',
  'contains',
  'propertyNames',
  'not',
  'if',
  'then',
  'else',
  'allOf',
  'anyOf',
  'oneOf',
  'contentSchema',
]);

const pointerChild = (pointer: string, key: string) =>
  `${pointer}/${key.replaceAll('~', '~0').replaceAll('/', '~1')}`;

const isObject = (value: unknown): value is object =>
  value !== null && typeof value === 'object';

const isSchemaMap = (key: string, value: unknown): value is object =>
  schemaMaps.has(key) && isObject(value) && !Array.isArray(value);

const nestedSchemaId = (value: object, pointer: string) =>
  pointer && '$id' in value && typeof value.$id === 'string'
    ? value.$id
    : undefined;

function* schemaEntries(value: object, pointer: string) {
  for (const [key, child] of Object.entries(value)) {
    const at = pointerChild(pointer, key);
    if (isSchemaMap(key, child)) {
      for (const [name, schema] of Object.entries(child)) {
        yield [schema as unknown, pointerChild(at, name)] as const;
      }
    } else if (schemaChildren.has(key)) {
      yield [child as unknown, at] as const;
    }
  }
}

export const resolvedUri = (reference: string, base: string) => {
  try {
    return new URL(reference, base).href;
  } catch {
    return undefined;
  }
};

export const collectNestedResources = (
  value: unknown,
  documentUri: string,
  baseUri: string,
  resources: Map<string, string>,
  anchors: Map<string, string>,
  pointer = '',
): void => {
  if (Array.isArray(value)) {
    value.forEach((entry, index) =>
      collectNestedResources(
        entry,
        documentUri,
        baseUri,
        resources,
        anchors,
        pointerChild(pointer, String(index)),
      ),
    );
    return;
  }
  if (!isObject(value)) return;
  const id = nestedSchemaId(value, pointer);
  const scope =
    id === undefined ? baseUri : (resolvedUri(id, baseUri) ?? baseUri);
  if (pointer && scope !== baseUri)
    resources.set(scope, `${documentUri}#${pointer}`);
  if ('$anchor' in value && typeof value.$anchor === 'string') {
    const anchorUri = resolvedUri(`#${value.$anchor}`, scope);
    if (anchorUri)
      anchors.set(
        anchorUri,
        pointer ? `${documentUri}#${pointer}` : documentUri,
      );
  }
  for (const [child, at] of schemaEntries(value, pointer)) {
    collectNestedResources(child, documentUri, scope, resources, anchors, at);
  }
};

function registeredReference(
  absolute: string,
  resources: Map<string, string>,
  anchors: Map<string, string>,
) {
  const anchor = anchors.get(absolute);
  if (anchor) return anchor;
  const target = new URL(absolute);
  const fragment = target.hash;
  target.hash = '';
  const resource = resources.get(target.href);
  if (!resource || (fragment && !fragment.startsWith('#/'))) return undefined;
  return resource + (resource.includes('#') ? fragment.slice(1) : fragment);
}

function rebaseReference(
  reference: string,
  scope: string,
  base: string,
  rootUri: string,
  resources: Map<string, string>,
  anchors: Map<string, string>,
) {
  const absolute = resolvedUri(reference, scope);
  const registered =
    absolute && registeredReference(absolute, resources, anchors);
  if (registered) return registered;
  if (reference === '#' || reference.startsWith('#/'))
    return base + (base === rootUri ? reference : reference.slice(1));
  if (reference.startsWith('#'))
    return base === rootUri ? rootUri + reference : reference;
  return absolute ?? reference;
}

export const rebaseLocalReferences = (
  value: unknown,
  documentUri: string,
  rootUri: string,
  resources: Map<string, string>,
  anchors: Map<string, string>,
  scopeUri: string,
  pointer = '',
  inheritedBase = rootUri,
): unknown => {
  if (Array.isArray(value))
    return value.map((entry, index) =>
      rebaseLocalReferences(
        entry,
        documentUri,
        rootUri,
        resources,
        anchors,
        scopeUri,
        pointerChild(pointer, String(index)),
        inheritedBase,
      ),
    );
  if (!isObject(value)) return value;
  // Monaco's JSON worker does not register nested $id resources separately.
  // Point their local references at the actual nested schema location.
  const id = nestedSchemaId(value, pointer);
  const base = id ? `${documentUri}#${pointer}` : inheritedBase;
  const scope =
    id === undefined ? scopeUri : (resolvedUri(id, scopeUri) ?? scopeUri);
  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => {
      if (key === '$ref' && typeof child === 'string') {
        return [
          key,
          rebaseReference(child, scope, base, rootUri, resources, anchors),
        ];
      }
      if (isSchemaMap(key, child)) {
        return [
          key,
          Object.fromEntries(
            Object.entries(child).map(([name, schema]) => [
              name,
              rebaseLocalReferences(
                schema,
                documentUri,
                rootUri,
                resources,
                anchors,
                scope,
                pointerChild(pointerChild(pointer, key), name),
                base,
              ),
            ]),
          ),
        ];
      }
      // Literal values in const, enum, defaults and examples are data.
      return [
        key,
        schemaChildren.has(key)
          ? rebaseLocalReferences(
              child,
              documentUri,
              rootUri,
              resources,
              anchors,
              scope,
              pointerChild(pointer, key),
              base,
            )
          : child,
      ];
    }),
  );
};

/** Find the authored subschema using identity. This keeps its enclosing $id
 * and local reference base when the widget edits a string's contents. */
export function schemaLocation(
  root: unknown,
  target: object,
  pointer = '',
): string | undefined {
  if (root === target) return pointer;
  if (!isObject(root)) return undefined;
  const children = Array.isArray(root)
    ? root.map(
        (schema, index) =>
          [schema as unknown, pointerChild(pointer, String(index))] as const,
      )
    : schemaEntries(root, pointer);
  for (const [child, at] of children) {
    const location = schemaLocation(child, target, at);
    if (location !== undefined) return location;
  }
  return undefined;
}
