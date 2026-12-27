export type TemporalPrecision = 'day' | 'minute' | 'second';

interface TemporalPoint<Point> {
  year(value: number): Point;
  month(value: number): Point;
  date(value: number): Point;
  startOf(unit: TemporalPrecision): Point;
  add(value: number, unit: TemporalPrecision): Point;
  subtract(value: number, unit: TemporalPrecision): Point;
  isBefore(point: Point): boolean;
  isAfter(point: Point): boolean;
  isSame(point: Point): boolean;
}

export interface TemporalBounds<Point> {
  min: Point | undefined;
  max: Point | undefined;
  empty: boolean;
}

const keywords = [
  ['formatMinimum', true, false],
  ['formatExclusiveMinimum', true, true],
  ['formatMaximum', false, false],
  ['formatExclusiveMaximum', false, true],
] as const;

type BoundsInput = Partial<Record<(typeof keywords)[number][0], unknown>>;

export function normalizeClockDay<Point extends TemporalPoint<Point>>(
  bound: Point,
): Point {
  return bound.year(2000).month(0).date(1);
}

function roundBound<Point extends TemporalPoint<Point>>(
  bound: Point,
  precision: TemporalPrecision,
  lower: boolean,
  exclusive: boolean,
): Point {
  const rounded = bound.startOf(precision);
  if (lower) {
    return rounded.isBefore(bound) || (exclusive && rounded.isSame(bound))
      ? rounded.add(1, precision)
      : rounded;
  }
  return exclusive && rounded.isSame(bound)
    ? rounded.subtract(1, precision)
    : rounded;
}

function emptyClockRange<Point extends TemporalPoint<Point>>(
  min: Point | undefined,
  max: Point | undefined,
  start: Point,
): boolean {
  return !!(
    (min && !min.isBefore(start.add(1, 'day'))) ||
    (max && max.isBefore(start))
  );
}

function tighterBound<Point extends TemporalPoint<Point>>(
  candidate: Point,
  previous: Point | undefined,
  lower: boolean,
): Point {
  if (!previous) return candidate;
  const tighter = lower
    ? candidate.isAfter(previous)
    : candidate.isBefore(previous);
  return tighter ? candidate : previous;
}

/** Intersect authored bounds at representable picker precision. */
export function createTemporalBoundsResolver<
  Point extends TemporalPoint<Point>,
>(
  parse: (value: string, formats: string[]) => Point | null | undefined,
  clockStart: () => Point,
) {
  return (
    schema: BoundsInput | undefined,
    formats: string[],
    precision: TemporalPrecision,
    timeOnly = false,
  ): TemporalBounds<Point> => {
    let min: Point | undefined;
    let max: Point | undefined;
    for (const [key, lower, exclusive] of keywords) {
      const raw = schema?.[key];
      const bound = typeof raw === 'string' ? parse(raw, formats) : undefined;
      if (!bound) continue;
      const candidate = roundBound(
        timeOnly ? normalizeClockDay(bound) : bound,
        precision,
        lower,
        exclusive,
      );
      if (lower) min = tighterBound(candidate, min, true);
      else max = tighterBound(candidate, max, false);
    }
    const inverted = min && max && min.isAfter(max);
    return {
      min,
      max,
      empty:
        !!inverted || (timeOnly && emptyClockRange(min, max, clockStart())),
    };
  };
}
