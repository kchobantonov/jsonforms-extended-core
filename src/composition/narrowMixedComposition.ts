type CompositionKeyword = 'allOf' | 'anyOf' | 'oneOf';

interface SchemaObject {
  readonly $ref?: string;
  readonly type?: string | readonly string[];
  readonly const?: unknown;
  readonly enum?: readonly unknown[];
  readonly allOf?: readonly MixedCompositionSchema[];
  readonly anyOf?: readonly MixedCompositionSchema[];
  readonly oneOf?: readonly MixedCompositionSchema[];
}

export type MixedCompositionSchema = boolean | SchemaObject;
export interface CompositionBudget {
  remaining: number;
}

function valueMatchesType(value: unknown, type: string): boolean {
  if (type === 'null') return value === null;
  if (type === 'array') return Array.isArray(value);
  if (type === 'object')
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  if (type === 'integer')
    return typeof value === 'number' && Number.isInteger(value);
  return typeof value === type;
}

function typeOverlaps(declared: string, selected: string): boolean {
  if (declared === selected) return true;
  return (
    (declared === 'integer' && selected === 'number') ||
    (declared === 'number' && selected === 'integer')
  );
}

function restrictBranches(
  keyword: CompositionKeyword,
  branches: readonly MixedCompositionSchema[],
  selected: string,
  budget: CompositionBudget,
): SchemaObject[] {
  const narrowed = branches.map((branch) =>
    narrowMixedComposition(branch, selected, budget),
  );
  // A false alternative contributes no matches. A false branch of allOf
  // makes that entire conjunction impossible.
  const retained =
    keyword === 'allOf'
      ? narrowed
      : narrowed.filter((branch) => branch !== false);
  const impossible = { type: selected, not: {} };
  if (retained.length === 0) return [impossible];
  return retained.map((branch) =>
    typeof branch === 'boolean' ? impossible : branch,
  );
}

/** Restrict a UI projection to the selected type without narrowing child value schemas. */
export function narrowMixedComposition(
  schema: MixedCompositionSchema,
  selected: string,
  budget: CompositionBudget = { remaining: 256 },
): MixedCompositionSchema {
  if (typeof schema === 'boolean') return schema ? { type: selected } : schema;
  if (--budget.remaining < 0 || schema.$ref) return schema;
  const declared =
    typeof schema.type === 'string' ? [schema.type] : (schema.type ?? []);
  if (declared.length && !declared.some((type) => typeOverlaps(type, selected)))
    return false;
  if ('const' in schema && !valueMatchesType(schema.const, selected))
    return false;
  const choices = schema.enum?.filter((value) =>
    valueMatchesType(value, selected),
  );
  if (choices?.length === 0) return false;
  return projectBranches(schema, selected, declared, choices, budget);
}

function projectBranches(
  schema: SchemaObject,
  selected: string,
  declared: readonly string[],
  choices: readonly unknown[] | undefined,
  budget: CompositionBudget,
): SchemaObject {
  const type =
    selected === 'number' &&
    declared.includes('integer') &&
    !declared.includes('number')
      ? 'integer'
      : selected;
  const next = { ...schema, ...(choices ? { enum: choices } : {}), type };
  for (const keyword of ['allOf', 'anyOf', 'oneOf'] as const) {
    const branches = schema[keyword];
    if (branches)
      next[keyword] = restrictBranches(keyword, branches, selected, budget);
  }
  return next;
}
