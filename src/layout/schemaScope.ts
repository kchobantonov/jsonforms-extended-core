const pointerSegments = (pointer: string): string[] => {
  const path = pointer.startsWith('#') ? pointer.slice(1) : pointer;
  if (path === '') return [];
  return (path.startsWith('/') ? path.slice(1) : path)
    .split('/')
    .map((segment) => segment.replaceAll('~1', '/').replaceAll('~0', '~'));
};

/** JSON Forms scope semantics, preserving every literal JSON Pointer member. */
export const scopeDataSegments = (scope: string): string[] => {
  const tokens = pointerSegments(scope);
  const result: string[] = [];
  for (let index = 0; index < tokens.length;) {
    const keyword = tokens[index++];
    if (keyword === 'then' || keyword === 'else') continue;
    const member = tokens[index++];
    if (keyword === 'oneOf' || keyword === 'anyOf' || keyword === 'allOf')
      continue;
    if (member !== undefined) result.push(member);
  }
  return result;
};

function localReference(record: Record<string, unknown>): string[] | undefined {
  const ref = Object.hasOwn(record, '$ref') ? record.$ref : undefined;
  return typeof ref === 'string' && ref.startsWith('#')
    ? pointerSegments(ref)
    : undefined;
}

function resolveComposition(
  record: Record<string, unknown>,
  tokens: string[],
  resolve: (node: unknown, tokens: string[]) => unknown,
): unknown {
  for (const keyword of ['oneOf', 'allOf', 'anyOf', 'then', 'else']) {
    if (!Object.hasOwn(record, keyword)) continue;
    const value = record[keyword];
    for (const branch of Array.isArray(value) ? value : [value]) {
      const result = resolve(branch, tokens);
      if (result !== undefined) return result;
    }
  }
  return undefined;
}

/**
 * JSON Forms schema lookup with literal members and boolean schemas preserved.
 * Keep its reference-first and composition-fallback order. Its current resolver
 * skips empty/hash members and only decodes the first escaped tilde.
 */
export const resolveScopeSchema = <Schema extends object>(
  schema: Schema | boolean | undefined,
  scope: string,
  rootSchema: Schema,
): Schema | boolean | undefined => {
  const active = new Map<object, Set<string>>();
  const resolve = (node: unknown, tokens: string[]): unknown => {
    if (typeof node !== 'object' || node === null)
      return tokens.length ? undefined : node;
    const path = JSON.stringify(tokens);
    const visited = active.get(node) ?? new Set<string>();
    if (visited.has(path)) return undefined;
    active.set(node, visited);
    visited.add(path);
    try {
      const record = node as Record<string, unknown>;
      const reference = localReference(record);
      if (reference !== undefined) {
        const target = resolve(rootSchema, reference);
        const resolved = resolve(target, tokens);
        if (resolved !== undefined) return resolved;
      }
      if (!tokens.length) return node;
      const [member, ...rest] = tokens;
      const direct = Object.hasOwn(record, member)
        ? resolve(record[member], rest)
        : undefined;
      return direct === undefined
        ? resolveComposition(record, tokens, resolve)
        : direct;
    } finally {
      visited.delete(path);
    }
  };
  return resolve(schema, pointerSegments(scope)) as
    | Schema
    | boolean
    | undefined;
};
