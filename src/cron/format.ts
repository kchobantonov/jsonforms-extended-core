import { FIELD_RANGE, namesFor, type CronField } from './fields.js';

/** One value as the picker shows it and the expression writes it: a name where the field has one. */
export function labelFor(value: number, field: CronField): string {
  const names = namesFor(field);
  if (!names) return String(value);
  return field === 'month' ? names[value - 1] : names[value];
}

function compactStep(
  values: readonly number[],
  low: number,
  high: number,
): string | undefined {
  if (values.length < 3) return undefined;
  const step = values[1] - values[0];
  if (step <= 1 || values[values.length - 1] + step <= high) return undefined;
  const even = values.every(
    (value, index) => index === 0 || value - values[index - 1] === step,
  );
  if (!even) return undefined;
  const start = values[0] === low ? '*' : values[0];
  return `${start}/${step}`;
}

/**
 * One field written as compactly as it can be said.
 *
 * Runs become ranges and an even spacing becomes a step, because that is how people write these
 * and a list of every value is not readable at a glance. Named fields are written with their names
 * and never with a step: a step on a name is not something every reader will be sure of, and the
 * list it would save is three characters long.
 */
export function formatField(
  values: readonly number[],
  field: CronField,
): string {
  const [low, high] = FIELD_RANGE[field];
  const sorted = [...new Set(values)]
    .filter((value) => value >= low && value <= high)
    .sort((a, b) => a - b);
  // An empty selection is "every", which is what clearing a field means. It is never written as
  // nothing, which would not be an expression.
  if (sorted.length === 0 || sorted.length === high - low + 1) return '*';

  if (!namesFor(field)) {
    const step = compactStep(sorted, low, high);
    if (step) return step;
  }

  const parts: string[] = [];
  let index = 0;
  while (index < sorted.length) {
    let end = index;
    while (end + 1 < sorted.length && sorted[end + 1] === sorted[end] + 1)
      end += 1;
    const first = labelFor(sorted[index], field);
    // Two in a row is written as two: `1-2` is no shorter than `1,2` and reads as less.
    if (end - index >= 2)
      parts.push(`${first}-${labelFor(sorted[end], field)}`);
    else
      for (let each = index; each <= end; each += 1)
        parts.push(labelFor(sorted[each], field));
    index = end + 1;
  }
  return parts.join(',');
}
