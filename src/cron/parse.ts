import {
  CRON_FIELDS,
  FIELD_RANGE,
  namesFor,
  type CronField,
} from './fields.js';

/** Macros Spring understands in place of all six fields. `@reboot` is not one of them. */
const MACROS = new Map([
  ['@yearly', '0 0 0 1 1 *'],
  ['@annually', '0 0 0 1 1 *'],
  ['@monthly', '0 0 0 1 * *'],
  ['@weekly', '0 0 0 * * 0'],
  ['@daily', '0 0 0 * * *'],
  ['@midnight', '0 0 0 * * *'],
  ['@hourly', '0 0 * * * *'],
]);

/** The six fields of an expression, or `undefined` when it does not have six. */
export function splitCron(expression: string): string[] | undefined {
  const trimmed = expression.trim();
  if (trimmed === '') return undefined;
  const expanded = MACROS.get(trimmed.toLowerCase()) ?? trimmed;
  const fields = expanded.split(/\s+/);
  return fields.length === 6 ? fields : undefined;
}

/** A field's six parts joined back into an expression. */
export function joinCron(fields: readonly string[]): string {
  return fields.join(' ');
}

/** A named or numeric value as the number Spring reads it as. */
function valueOf(text: string, field: CronField): number | undefined {
  const names = namesFor(field);
  if (names) {
    const index = names.indexOf(text.toUpperCase());
    if (index >= 0) return field === 'month' ? index + 1 : index;
  }
  if (!/^\d+$/.test(text)) return undefined;
  const number = Number(text);
  // Both `0` and `7` are Sunday; the set keeps one of them.
  if (field === 'dayOfWeek' && number === 7) return 0;
  const [low, high] = FIELD_RANGE[field];
  return number >= low && number <= high ? number : undefined;
}

// A single value with a step (5/10) runs to the field's upper bound.
// Wrapping ranges such as FRI-MON must stay editable as text.
function pickerRange(
  range: string,
  field: CronField,
  stepped: boolean,
): [number, number] | undefined {
  // Spring accepts '?' as a wildcard only in the two day fields.
  if (range === '?' && field !== 'dayOfMonth' && field !== 'dayOfWeek')
    return undefined;
  if (range === '*' || range === '?') return FIELD_RANGE[field];

  const [start, end, ...extra] = range.split('-');
  if (extra.length > 0) return undefined;
  const first = valueOf(start, field);
  if (first === undefined) return undefined;
  if (end === undefined)
    return [first, stepped ? FIELD_RANGE[field][1] : first];
  const last = valueOf(end, field);
  if (last === undefined || last < first) return undefined;
  return [first, last];
}

function addPickerPart(
  part: string,
  field: CronField,
  selected: Set<number>,
): boolean {
  const [range, step, ...rest] = part.split('/');
  if (rest.length > 0 || (step !== undefined && !/^\d+$/.test(step)))
    return false;
  const by = Number(step ?? 1);
  if (!Number.isSafeInteger(by) || by < 1) return false;
  const bounds = pickerRange(range, field, step !== undefined);
  if (!bounds) return false;
  const [from, to] = bounds;
  for (let each = from; each <= to; each += by) selected.add(each);
  return true;
}

/**
 * The values one field selects, or `undefined` when it does not select a set.
 *
 * `undefined` is the honest answer for `L`, `W` and `#` — "the last weekday of the month" is not a
 * list of days, and turning it into one would change what the schedule does. It is also the answer
 * for anything malformed, which is what lets the caller tell a field it can offer choices for from
 * one it has to leave as text.
 */
export function parseField(
  text: string,
  field: CronField,
): number[] | undefined {
  const value = text.trim();
  if (value === '') return undefined;
  if (value === '*') {
    const [low, high] = FIELD_RANGE[field];
    return Array.from({ length: high - low + 1 }, (_, index) => low + index);
  }

  const selected = new Set<number>();
  for (const part of value.split(',')) {
    if (!addPickerPart(part, field, selected)) return undefined;
  }
  return [...selected].sort((left, right) => left - right);
}

function validDayModifier(part: string, field: CronField): boolean {
  const upper = part.toUpperCase();
  if (field === 'dayOfMonth') {
    if (upper === 'L' || upper === 'LW') return true;
    const offset = /^L-(\d+)$/.exec(upper);
    if (offset) return Number(offset[1]) <= 30;
    const weekday = /^(\d+)W$/.exec(upper);
    return !!weekday && Number(weekday[1]) >= 1 && Number(weekday[1]) <= 31;
  }
  if (field !== 'dayOfWeek') return false;
  if (upper === 'L') return true;
  const weekday = /^(\d|[A-Z]{3})(?:L|#[1-5])$/.exec(upper);
  return !!weekday && valueOf(weekday[1], field) !== undefined;
}

/** Validate the reference editor profile, including raw wrapping ranges. */
function validField(value: string, field: CronField): boolean {
  if (parseField(value, field) !== undefined) return true;
  return value.split(',').every((part) => {
    if (parseField(part, field) !== undefined) return true;
    if (validDayModifier(part, field)) return true;
    // Keep wrapping ranges as text, with exact token/range/step validation.
    const match = /^([^/,-]+)-([^/,-]+)(?:\/(\d+))?$/.exec(part);
    return (
      !!match &&
      valueOf(match[1], field) !== undefined &&
      valueOf(match[2], field) !== undefined &&
      (match[3] === undefined ||
        (Number.isSafeInteger(Number(match[3])) && Number(match[3]) > 0))
    );
  });
}

/** Return the reference profile diagnostic as a message key. */
export function cronProblem(expression: string): string | undefined {
  const fields = splitCron(expression);
  if (!fields) return 'sixFields';
  const bad = CRON_FIELDS.findIndex(
    (field, index) => !validField(fields[index], field),
  );
  return bad < 0 ? undefined : CRON_FIELDS[bad];
}
