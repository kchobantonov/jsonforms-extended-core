import { resolveBooleanOption } from '../options/boolean.js';

/** Resolve authored booleans before renderer-specific defaults. */
export function resolveClearable(
  options: { clearable?: unknown } | undefined,
  config: Record<string, unknown> | undefined,
  presentationDefault: boolean,
): boolean {
  return resolveBooleanOption(
    options?.clearable,
    config?.clearable,
    presentationDefault,
  );
}

/** The caller supplies authored options, before upstream defaults are injected. */
export function resolveRestrict(
  options: { restrict?: unknown } | undefined,
  config: Record<string, unknown> | undefined,
): boolean {
  return resolveBooleanOption(options?.restrict, config?.restrict, true);
}

/** A checkbox group is cleared in one write, with the ordinary array limits. */
export function canClearCheckboxGroup(
  data: unknown,
  restrict: boolean,
  minItems?: number,
): boolean {
  return (
    Array.isArray(data) &&
    data.length > 0 &&
    (!restrict || (minItems ?? 0) <= 0)
  );
}

/** Show actual imported JSON data without making it a selectable option. */
export function choiceValueText(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

export * from './arrayErrors.js';
export * from './arrayMutation.js';
export * from './arraySelection.js';

/** A boolean constant constrains validation and retains the default Boolean editor. */
export function isBooleanConstantSchema(schema: {
  type?: unknown;
  const?: unknown;
  enum?: unknown;
  oneOf?: unknown;
}): boolean {
  const type = schema.type;
  return (
    (type === 'boolean' ||
      (Array.isArray(type) && type.length === 1 && type[0] === 'boolean')) &&
    typeof schema.const === 'boolean' &&
    schema.enum === undefined &&
    schema.oneOf === undefined
  );
}
