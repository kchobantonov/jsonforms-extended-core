import { CRON_FIELDS, FIELD_RANGE, type CronField } from './fields.js';
import { formatField } from './format.js';
import { parseField, splitCron } from './parse.js';

/**
 * How often the schedule repeats — the coarsest thing it puts a condition on.
 *
 * This is what the picker asks first, because it decides which of the six fields are worth showing:
 * a schedule that runs every hour has nothing to say about which day it is, and five dropdowns of
 * "every" is a form that hides its own answer. Derived rather than stored, so an expression typed
 * into the field opens on the period it actually describes.
 */
export type CronPeriod =
  | 'year'
  | 'month'
  | 'week'
  | 'day'
  | 'hour'
  | 'minute'
  | 'second';

/** Coarsest first: the order a period is decided in, and the order the picker lists fields in. */
const BY_PERIOD: ReadonlyArray<readonly [CronPeriod, CronField]> = [
  ['year', 'month'],
  ['month', 'dayOfMonth'],
  ['week', 'dayOfWeek'],
  ['day', 'hour'],
  ['hour', 'minute'],
  ['minute', 'second'],
];

/** Whether a field says anything at all, rather than standing for every value it could take. */
export function isEvery(text: string, field: CronField): boolean {
  const values = parseField(text, field);
  const [low, high] = FIELD_RANGE[field];
  return values !== undefined && values.length === high - low + 1;
}

export function periodOf(fields: readonly string[]): CronPeriod {
  for (const [period, field] of BY_PERIOD) {
    if (!isEvery(fields[CRON_FIELDS.indexOf(field)], field)) return period;
  }
  return 'second';
}

/**
 * The fields the picker shows for a period, coarsest first.
 *
 * Everything finer than the period, which is what "repeats every X" leaves to be decided. A period
 * of `week` hides the day of the month, since naming both days would mean "the 5th, and only when
 * it is a Monday" — legal under Spring's AND, and never what picking a weekday meant.
 */
export function fieldsForPeriod(period: CronPeriod): CronField[] {
  const from = BY_PERIOD.findIndex(([each]) => each === period);
  if (from < 0) return [];
  return (
    BY_PERIOD.slice(from)
      .map(([, field]) => field)
      // A weekly schedule picks weekdays, not days of the month.
      .filter((field) => !(period === 'week' && field === 'dayOfMonth'))
  );
}

/**
 * Whether two expressions schedule the same thing.
 *
 * The point is to **not write**. `0 0/15 * * * *` and its asterisk spelling select the same
 * minutes, and `@daily` is `0 0 0 * * *`; opening the picker on one and pressing OK without
 * touching anything must leave the field exactly as it was. Rewriting it would mark the field
 * dirty on its own and quietly replace what a server sent — the same rule the duration control
 * keeps for `P1DT0H` against `P1D`, and the one section 18 states as "existing data must not be
 * silently normalized solely because the renderer is mounted".
 *
 * Compared as **values**, field by field, which is the only comparison that answers this: the two
 * spellings are different strings and the same schedule. A field neither side can state as a set is
 * compared as text, because two pieces of syntax this does not model are only known to agree when
 * they are identical.
 */
export function sameExpression(left: string, right: string): boolean {
  if (left.trim() === right.trim()) return true;
  const a = splitCron(left);
  const b = splitCron(right);
  if (!a || !b) return false;
  return CRON_FIELDS.every((field, index) => {
    const one = parseField(a[index], field);
    const other = parseField(b[index], field);
    if (one === undefined || other === undefined) return a[index] === b[index];
    return (
      one.length === other.length &&
      one.every((value, at) => value === other[at])
    );
  });
}

/** Every field standing for every value: what a picker opened on nothing has chosen so far. */
export const NOTHING_CHOSEN: readonly string[] = ['*', '*', '*', '*', '*', '*'];

/**
 * How coarse each field is, for deciding what is "finer than" what.
 *
 * The two day fields share a rank because they answer the same question — which day — by two
 * different routes, and neither is finer than the other.
 */
const COARSENESS: Record<CronField, number> = {
  month: 0,
  dayOfMonth: 1,
  dayOfWeek: 1,
  hour: 2,
  minute: 3,
  second: 4,
};

/**
 * A period's fields with everything coarser than it standing down to every.
 *
 * The period is a **lens**, not data: it decides which rows are worth showing and nothing else, so
 * this seeds nothing and selects nothing. The one thing it must do is drop the conditions the lens
 * is about to hide — a monthly schedule switched to daily that kept its day of the month would
 * still run once a month, with nothing on screen saying so, because the row that said it is gone.
 */
export function standDown(
  fields: readonly string[],
  period: CronPeriod,
): string[] {
  const shown = new Set(fieldsForPeriod(period));
  return CRON_FIELDS.map((field, index) =>
    shown.has(field) ? (fields[index] ?? '*') : '*',
  );
}

/**
 * The time of day a choice implies, where it has not been said.
 *
 * Picking nine o'clock means **nine o'clock**, not every second of the hour after it — but in cron
 * a field left alone means every value, so `* * 9 * * *` is 3600 executions and not one. So
 * choosing a value pins the time fields below it that are still saying "every".
 *
 * Only downwards, only the time fields, and only when something was actually chosen. Clearing a
 * field pins nothing, and the day and month fields are never filled in on someone's behalf: that
 * would be the picker deciding which day the schedule runs, which is the question being asked.
 * Every pin it does make is one selection away from being undone, so "every minute during the 9am
 * hour" is still reachable — it is just no longer what picking an hour silently means.
 */
export function withTimeDefaults(
  fields: readonly string[],
  changed: CronField,
): string[] {
  const from = COARSENESS[changed];
  return CRON_FIELDS.map((field, index) => {
    const text = fields[index] ?? '*';
    const isTime = field === 'hour' || field === 'minute' || field === 'second';
    if (!isTime || COARSENESS[field] <= from || !isEvery(text, field))
      return text;
    return formatField([FIELD_RANGE[field][0]], field);
  });
}
