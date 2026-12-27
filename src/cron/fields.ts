/** A placeholder for an empty field: every fifteen minutes, on the minute. */
export const DEFAULT_CRON = '0 0/15 * * * *';

/** The six fields, in the order an expression writes them. */
export const CRON_FIELDS = [
  'second',
  'minute',
  'hour',
  'dayOfMonth',
  'month',
  'dayOfWeek',
] as const;

export type CronField = (typeof CRON_FIELDS)[number];

/** Day-of-week names Spring accepts, in the order it numbers them. */
export const DAY_NAMES = [
  'SUN',
  'MON',
  'TUE',
  'WED',
  'THU',
  'FRI',
  'SAT',
] as const;

/** Month names Spring accepts. `JAN` is 1, so this list is offset by one from its values. */
export const MONTH_NAMES = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
] as const;

/**
 * The range a field's **values** live in.
 *
 * Day-of-week stops at 6 although Spring also accepts `7` for Sunday: a set with two Sundays in it
 * would offer the same day twice in the picker. `7` is folded to `0` on the way in and never
 * written back out.
 */
export const FIELD_RANGE: Record<CronField, [number, number]> = {
  second: [0, 59],
  minute: [0, 59],
  hour: [0, 23],
  dayOfMonth: [1, 31],
  month: [1, 12],
  dayOfWeek: [0, 6],
};

/** The names a field's values may be written with, where it has any. */
export function namesFor(field: CronField): readonly string[] | undefined {
  if (field === 'dayOfWeek') return DAY_NAMES;
  if (field === 'month') return MONTH_NAMES;
  return undefined;
}
