import isEqual from 'lodash/isEqual.js';
import type { ArrayChoice } from './arraySelection.js';

/** The current value as an array, without inventing one. */
export const asArrayValue = (data: unknown): unknown[] =>
  Array.isArray(data) ? data : [];

/**
 * Value identity for selection, duplicate prevention and removal.
 *
 * `isEqual` rather than `===` so a structured constant loaded as a different
 * object instance still matches its choice, and rather than `String(value)` so
 * numeric `1` and string `"1"` stay apart - both of which the specification
 * calls out by name.
 */
export const sameChoice = (a: unknown, b: unknown): boolean => isEqual(a, b);

export const isSelected = (values: unknown[], value: unknown): boolean =>
  values.some((entry) => sameChoice(entry, value));

/**
 * Adds a value, appending in interaction order.
 *
 * `unique` refuses a duplicate rather than silently collapsing one, so a
 * `uniqueItems` array cannot be pushed into an invalid state by this control
 * while a free-entry chips field can still repeat a token.
 */
export const addChoice = (
  values: unknown[],
  value: unknown,
  unique: boolean,
): unknown[] =>
  unique && isSelected(values, value) ? values : [...values, value];

/**
 * Removes **one occurrence**, identified by position when given.
 *
 * The specification: "in presentations allowing repeated values, removal must
 * identify the intended occurrence", and "a removal request for a value that is
 * no longer present must not change unrelated items" - so a missing target
 * returns the array untouched rather than falling back to an index, which would
 * delete somebody else's value.
 */
export const removeChoiceAt = (values: unknown[], index: number): unknown[] =>
  !Number.isInteger(index) || index < 0 || index >= values.length
    ? values
    : values.filter((_, position) => position !== index);

export const removeChoice = (values: unknown[], value: unknown): unknown[] =>
  removeChoiceAt(
    values,
    values.findIndex((entry) => sameChoice(entry, value)),
  );

export interface ArrayChoiceLimits {
  minItems?: number;
  maxItems?: number;
  /** False lets the validator report a breach instead of preventing it. */
  restrict: boolean;
}

export const canAddChoice = (
  values: unknown[],
  { maxItems, restrict }: ArrayChoiceLimits,
): boolean => !restrict || maxItems === undefined || values.length < maxItems;

export const canRemoveChoice = (
  values: unknown[],
  { minItems, restrict }: ArrayChoiceLimits,
): boolean => !restrict || minItems === undefined || values.length > minItems;

/** Apply one native multi-select change atomically, keeping new choices in event order. */
export const selectArrayChoices = (
  values: unknown[],
  choices: ReadonlyArray<ArrayChoice & { id: string }>,
  selectedIds: readonly string[],
  nextIds: readonly string[],
  limits: ArrayChoiceLimits,
): unknown[] => {
  let next = values;
  for (const choice of choices) {
    if (!selectedIds.includes(choice.id) || nextIds.includes(choice.id))
      continue;
    next = removeChoice(next, choice.value);
  }
  for (const id of nextIds) {
    if (selectedIds.includes(id)) continue;
    const choice = choices.find((candidate) => candidate.id === id);
    if (!choice || typeof choice.value !== 'string') return values;
    next = addChoice(next, choice.value, true);
  }
  if (
    limits.restrict &&
    ((limits.minItems !== undefined && next.length < limits.minItems) ||
      (limits.maxItems !== undefined && next.length > limits.maxItems))
  )
    return values;
  return next;
};
