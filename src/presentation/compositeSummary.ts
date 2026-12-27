import { dynamicCellValue } from '../dynamic/boundValue.js';
import {
  resolveScopeSchema,
  scopeDataSegments,
} from '../layout/schemaScope.js';

export interface CompositeSummary {
  text: string;
  /** A generated description can use the renderer's secondary typography. */
  generated: boolean;
}

type SummaryKey =
  | 'composite.summary.item'
  | 'composite.summary.items'
  | 'composite.summary.more'
  | 'composite.summary.unset'
  | 'composite.summary.emptyObject'
  | 'composite.summary.unspecified'
  | 'composite.summary.details';

type SummaryMessage = (
  key: SummaryKey,
  params?: Record<string, unknown>,
) => string;
const generated = (text: string): CompositeSummary => ({
  text,
  generated: true,
});
const literal = (text: string): CompositeSummary => ({
  text,
  generated: false,
});

function usableValue(value: unknown): string | undefined {
  if (value == null || typeof value === 'object') return;
  const text = String(value);
  return text.trim() ? text : undefined;
}

function arrayPreview(items: unknown[], scope: string): string[] {
  const segments = scopeDataSegments(scope);
  const preview: string[] = [];
  for (const item of items) {
    const text = usableValue(dynamicCellValue(item, segments));
    if (text !== undefined) preview.push(text);
    if (preview.length === 2) break;
  }
  return preview;
}

function arraySummary(
  items: unknown[],
  scope: string | undefined,
  message: SummaryMessage,
) {
  const preview = scope && items.length ? arrayPreview(items, scope) : [];
  const count = items.length - preview.length;
  if (!preview.length) {
    const key =
      count === 1 ? 'composite.summary.item' : 'composite.summary.items';
    return generated(message(key, { count }).replace('{count}', String(count)));
  }
  const suffix = count
    ? ' ' +
      message('composite.summary.more', { count }).replace(
        '{count}',
        String(count),
      )
    : '';
  return literal(preview.join(', ') + suffix);
}

export function resolveCompositeSummary(
  data: unknown,
  scope: string | undefined,
  title: string | undefined,
  message: SummaryMessage,
  fieldLabel: (segments: string[]) => string | undefined,
): CompositeSummary {
  if (data == null) return generated(message('composite.summary.unset'));
  if (Array.isArray(data)) return arraySummary(data, scope, message);
  if (typeof data !== 'object') return literal(String(data));
  if (Object.keys(data).length === 0)
    return generated(message('composite.summary.emptyObject'));
  if (scope) {
    const segments = scopeDataSegments(scope);
    const value = usableValue(dynamicCellValue(data, segments));
    if (value !== undefined) return literal(value);
    const label = fieldLabel(segments);
    if (label !== undefined)
      return generated(
        message('composite.summary.unspecified', { label }).replace(
          '{label}',
          label,
        ),
      );
  }
  return generated(title ?? message('composite.summary.details'));
}

/** Resolve the localized field fallback through a renderer's JSON Forms label adapter. */
export function createCompositeSummaryLabel<
  Schema extends { title?: string },
  Control extends { scope: string; label?: unknown },
>(
  schema: Schema | undefined,
  summary: Control | undefined,
  title: string | undefined,
  cleanLabel: (member: string) => string,
  translate: (
    field: Schema | undefined,
    control: Control,
    path: string,
    fallback: string,
  ) => string,
): (segments: string[]) => string | undefined {
  return (segments) => {
    if (!summary) return undefined;
    const resolved = schema
      ? resolveScopeSchema(schema, summary.scope, schema)
      : undefined;
    const field = typeof resolved === 'object' ? resolved : undefined;
    const last = segments[segments.length - 1];
    const fallback =
      typeof summary.label === 'string'
        ? summary.label
        : (field?.title ?? (last ? cleanLabel(last) : title));
    return fallback
      ? translate(field, summary, segments.join('.'), fallback)
      : undefined;
  };
}

export function createCompositeSummaryPresentation<
  Schema extends { title?: string },
  Control extends { scope: string; label?: unknown },
>(
  cleanLabel: (member: string) => string,
  labelKey: (
    field: Schema | undefined,
    control: Control,
    path: string,
  ) => string,
) {
  return (
    data: unknown,
    summary: Control | undefined,
    title: string | undefined,
    translate: (key: string, fallback: string) => string,
    message: SummaryMessage,
    schema?: Schema,
  ): CompositeSummary =>
    resolveCompositeSummary(
      data,
      summary?.scope,
      title,
      message,
      createCompositeSummaryLabel(
        schema,
        summary,
        title,
        cleanLabel,
        (field, control, path, fallback) =>
          translate(labelKey(field, control, path), fallback),
      ),
    );
}
