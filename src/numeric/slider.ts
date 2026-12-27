import {
  numericBounds,
  type NumericBound,
  type NumericSchema,
} from './index.js';

interface SliderSchema extends NumericSchema {
  readonly default?: unknown;
  readonly type?: unknown;
}

function decimal(value: number) {
  const [mantissa, exponent = '0'] = String(value).split('e');
  const [whole, fraction = ''] = mantissa.split('.');
  const scale = fraction.length - Number(exponent);
  return {
    coefficient:
      BigInt(whole + fraction) * (scale < 0 ? 10n ** BigInt(-scale) : 1n),
    scale: Math.max(0, scale),
  };
}

function floor(n: bigint, d: bigint) {
  return n / d - (n < 0n && n % d !== 0n ? 1n : 0n);
}

function gcd(a: bigint, b: bigint): bigint {
  return b === 0n ? a : gcd(b, a % b);
}

// A float just inside an open endpoint keeps even a sub-unit interval usable.
function adjacentFloat(value: number, direction: 1 | -1) {
  if (value === 0) return direction * Number.MIN_VALUE;
  const bits = new DataView(new ArrayBuffer(8));
  bits.setFloat64(0, value);
  const increment = value > 0 ? direction : -direction;
  bits.setBigUint64(0, bits.getBigUint64(0) + BigInt(increment));
  return bits.getFloat64(0);
}

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

function continuousState(
  lower: NumericBound,
  upper: NumericBound,
  candidate: number | undefined,
) {
  const minimum = lower.exclusive ? adjacentFloat(lower.value, 1) : lower.value;
  const maximum = upper.exclusive
    ? adjacentFloat(upper.value, -1)
    : upper.value;
  const span = maximum - minimum;
  const usable =
    minimum <= maximum &&
    Math.max(Math.abs(minimum), Math.abs(maximum), span) <=
      Number.MAX_SAFE_INTEGER;
  const finerStep =
    lower.exclusive ||
    upper.exclusive ||
    (usable && decimal(maximum).scale > decimal(minimum).scale);
  // An increment larger than a short closed interval can make End
  // unreachable on widgets that snap keyboard movements to the grid.
  const step =
    finerStep && span > 0
      ? Math.min(1, span / 100 || span)
      : span > 0
        ? Math.min(1, span)
        : 1;
  const accepts = (value: unknown): value is number =>
    usable && isNumber(value) && value >= minimum && value <= maximum;
  return {
    minimum,
    maximum,
    step,
    usable,
    precisionLimited: !usable && minimum <= maximum,
    position: Math.min(maximum, Math.max(minimum, candidate ?? minimum)),
    accepts,
  };
}

function decimalGrid(step: number, integer: boolean) {
  const increment = decimal(step);
  const scale = integer ? 0 : increment.scale;
  const stride = integer
    ? increment.coefficient /
      gcd(increment.coefficient, 10n ** BigInt(increment.scale))
    : increment.coefficient;
  const units = 10n ** BigInt(scale);
  const quotient = (value: number) => {
    const input = decimal(value);
    return {
      numerator: input.coefficient * units,
      denominator: stride * 10n ** BigInt(input.scale),
    };
  };
  const at = (index: bigint) => Number(`${index * stride}e-${scale}`);
  return { at, quotient, scale, stride };
}

type DecimalGrid = ReturnType<typeof decimalGrid>;

function gridFitsWidget(
  { scale, stride }: DecimalGrid,
  first: bigint,
  last: bigint,
) {
  const abs = (value: bigint) => (value < 0n ? -value : value);
  const largest =
    abs(first) > abs(last) ? abs(first) * stride : abs(last) * stride;
  const safeInteger = BigInt(Number.MAX_SAFE_INTEGER);
  // Bound the whole decimal grid, including its interior, before the widget
  // tries to round any of its positions.
  return scale === 0
    ? largest <= safeInteger && (last - first) * stride <= safeInteger
    : scale <= 100 && largest < 10n ** 15n;
}

function exactSinglePosition({ at, quotient }: DecimalGrid, index: bigint) {
  const minimum = at(index);
  // A singleton only needs to round-trip its one position. The widget adapter
  // commits that position explicitly.
  if (!isNumber(minimum)) return false;
  if (Number.isInteger(minimum) && !Number.isSafeInteger(minimum)) return false;
  const ratio = quotient(minimum);
  return ratio.numerator === index * ratio.denominator;
}

function closestGridPosition(
  { at, quotient }: DecimalGrid,
  candidate: number,
  first: bigint,
  last: bigint,
) {
  const ratio = quotient(candidate);
  const nearest = floor(
    2n * ratio.numerator + ratio.denominator,
    2n * ratio.denominator,
  );
  return at(nearest < first ? first : nearest > last ? last : nearest);
}

function gridState(
  authoredStep: number,
  integer: boolean,
  lower: NumericBound,
  upper: NumericBound,
  candidate: number | undefined,
) {
  const validStep = isNumber(authoredStep) && authoredStep > 0;
  const grid = decimalGrid(validStep ? authoredStep : 1, integer);
  const { at, quotient } = grid;
  const minRatio = quotient(lower.value);
  const maxRatio = quotient(upper.value);
  const first =
    -floor(-minRatio.numerator, minRatio.denominator) +
    (lower.exclusive && minRatio.numerator % minRatio.denominator === 0n
      ? 1n
      : 0n);
  const last =
    floor(maxRatio.numerator, maxRatio.denominator) -
    (upper.exclusive && maxRatio.numerator % maxRatio.denominator === 0n
      ? 1n
      : 0n);
  const minimum = at(first);
  const maximum = at(last);
  const usable =
    validStep &&
    first <= last &&
    (first === last
      ? exactSinglePosition(grid, first)
      : gridFitsWidget(grid, first, last));
  const accepts = (value: unknown): value is number => {
    if (!usable || !isNumber(value) || value < minimum || value > maximum)
      return false;
    const ratio = quotient(value);
    return ratio.numerator % ratio.denominator === 0n;
  };

  const position =
    usable && candidate !== undefined
      ? closestGridPosition(grid, candidate, first, last)
      : minimum;
  return {
    minimum,
    maximum,
    step: first === last ? 1 : at(1n),
    position,
    usable,
    precisionLimited: validStep && first <= last && !usable,
    accepts,
  };
}

export function sliderState(schema: SliderSchema, data: unknown) {
  const bounds = numericBounds(schema);
  const lower = bounds.minimum ?? { value: 0, exclusive: false };
  const upper = bounds.maximum ?? { value: 100, exclusive: false };
  const candidate = isNumber(data)
    ? data
    : isNumber(schema.default)
      ? schema.default
      : undefined;
  const integer = schema.type === 'integer';
  const state =
    !integer && schema.multipleOf === undefined
      ? continuousState(lower, upper, candidate)
      : gridState(schema.multipleOf ?? 1, integer, lower, upper, candidate);
  return {
    minimum: state.usable ? state.minimum : 0,
    maximum: state.usable ? state.maximum : 1,
    step: state.usable ? state.step : 1,
    position: state.usable ? state.position : 0,
    usable: state.usable,
    precisionLimited: state.precisionLimited,
    singleValue: state.usable && state.minimum === state.maximum,
    missing: data === undefined,
    invalid: data !== undefined && !state.accepts(data),
    accepts: state.accepts,
  };
}
