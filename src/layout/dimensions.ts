import type { Dimension } from './sizingTypes.js';

export const isPositiveInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0;

export const isUsableWeight = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;

/** "dimensions non-negative where appropriate". */
export const isDimension = (value: unknown): value is Dimension =>
  (typeof value === 'number' && Number.isFinite(value) && value >= 0) ||
  (typeof value === 'string' && value.trim().length > 0);

/** A number is CSS pixels; a string is passed through as authored. */
export const toCss = (value: Dimension): string =>
  typeof value === 'number' ? `${value}px` : value;
