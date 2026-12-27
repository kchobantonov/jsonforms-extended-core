import type { CelTextEnvironment } from './types.js';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const TIME_ONLY = /^\d{2}:\d{2}(:\d{2})?(\.\d+)?$/;

interface Instant {
  date: Date;
  /** `UTC` where the value denotes a day or a clock time rather than a moment. */
  timeZone?: string;
}

const toInstant = (value: unknown): Instant => {
  /*
    A `Date` is accepted because host `context` may legitimately carry one.
    It never comes from `data`.
  */
  if (value instanceof Date) {
    return { date: value };
  }
  const text = String(value);
  const parse = (iso: string, timeZone?: string): Instant => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) {
      throw new Error(`not a date: ${text}`);
    }
    return { date, timeZone };
  };
  if (DATE_ONLY.test(text)) {
    return parse(`${text}T00:00:00Z`, UTC);
  }
  if (TIME_ONLY.test(text)) {
    // Any date will do; only the clock is shown.
    return parse(`1970-01-01T${text}Z`, UTC);
  }
  return parse(text);
};

const UTC = 'UTC';

/** CEL integers arrive as `bigint`; `Intl` handles both, `Number()` is for safety. */
const toNumeric = (value: unknown): number | bigint =>
  typeof value === 'bigint' ? value : Number(value);

const numericTypes = ['double', 'int'] as const;
const temporalTypes = ['string', 'google.protobuf.Timestamp'] as const;
const temporalFormats: ReadonlyArray<
  readonly [string, Intl.DateTimeFormatOptions]
> = [
  ['date', { dateStyle: 'medium' }],
  ['time', { timeStyle: 'short' }],
  ['dateTime', { dateStyle: 'medium', timeStyle: 'short' }],
];

export function withNumericFunctions<
  Environment extends CelTextEnvironment<Environment>,
>(environment: Environment, locale: string): Environment {
  const number = (value: unknown, digits?: unknown) =>
    new Intl.NumberFormat(
      locale,
      digits === undefined
        ? undefined
        : {
            minimumFractionDigits: Number(digits),
            maximumFractionDigits: Number(digits),
          },
    ).format(toNumeric(value));
  const currency = (value: unknown, code: unknown) =>
    new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: String(code),
    }).format(toNumeric(value));
  const percent = (value: unknown) =>
    new Intl.NumberFormat(locale, { style: 'percent' }).format(
      toNumeric(value),
    );
  // JSON numbers are CEL doubles; integer literals and size() results are CEL ints.
  for (const type of numericTypes) {
    environment.registerFunction(`number(${type}): string`, number);
    environment.registerFunction(`number(${type}, int): string`, number);
    environment.registerFunction(`currency(${type}, string): string`, currency);
    environment.registerFunction(`percent(${type}): string`, percent);
  }
  return environment;
}

export function withTemporalFunctions<
  Environment extends CelTextEnvironment<Environment>,
>(environment: Environment, locale: string): Environment {
  for (const [name, style] of temporalFormats) {
    const format = (value: unknown) => {
      const { date, timeZone } = toInstant(value);
      return new Intl.DateTimeFormat(locale, { ...style, timeZone }).format(
        date,
      );
    };
    for (const type of temporalTypes) {
      environment.registerFunction(`${name}(${type}): string`, format);
    }
  }
  return environment;
}
