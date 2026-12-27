import { describe, expect, it } from 'vite-plus/test';
import {
  canClearCheckboxGroup,
  choiceValueText,
  isBooleanConstantSchema,
  resolveClearable,
  resolveRestrict,
} from '../../src/index.js';

describe('portable choice behavior', () => {
  it('recognizes Boolean constants while preserving explicit choice schemas', () => {
    expect(isBooleanConstantSchema({ type: 'boolean', const: true })).toBe(
      true,
    );
    expect(isBooleanConstantSchema({ type: ['boolean'], const: false })).toBe(
      true,
    );
    expect(isBooleanConstantSchema({ type: 'boolean' })).toBe(false);
    expect(
      isBooleanConstantSchema({ type: ['boolean', 'null'], const: false }),
    ).toBe(false);
    expect(isBooleanConstantSchema({ type: 'string', const: 'true' })).toBe(
      false,
    );
    expect(isBooleanConstantSchema({ type: 'boolean', const: 'true' })).toBe(
      false,
    );
    expect(
      isBooleanConstantSchema({ type: 'boolean', const: true, enum: [true] }),
    ).toBe(false);
    expect(
      isBooleanConstantSchema({
        type: 'boolean',
        const: true,
        oneOf: [{ const: true }],
      }),
    ).toBe(false);
  });
  it('resolves the local boolean, global boolean and presentation default in order', () => {
    expect(
      resolveClearable({ clearable: false }, { clearable: true }, true),
    ).toBe(false);
    expect(
      resolveClearable({ clearable: true }, { clearable: false }, false),
    ).toBe(true);
    expect(resolveClearable(undefined, { clearable: false }, true)).toBe(false);
    expect(resolveClearable(undefined, { clearable: true }, false)).toBe(true);
    expect(
      resolveClearable({ clearable: 'false' }, { clearable: 'true' }, false),
    ).toBe(false);
    expect(resolveClearable(undefined, undefined, true)).toBe(true);
  });
  it('defaults restriction on only when neither authored option is boolean', () => {
    expect(resolveRestrict({ restrict: false }, { restrict: true })).toBe(
      false,
    );
    expect(resolveRestrict({ restrict: true }, { restrict: false })).toBe(true);
    expect(resolveRestrict(undefined, { restrict: false })).toBe(false);
    expect(resolveRestrict(undefined, { restrict: true })).toBe(true);
    expect(resolveRestrict({ restrict: 'false' }, { restrict: null })).toBe(
      true,
    );
  });
  it('clears only a nonempty selection within its mutation constraints', () => {
    expect(canClearCheckboxGroup(['a'], true, 1)).toBe(false);
    expect(canClearCheckboxGroup(['a'], false, 1)).toBe(true);
    expect(canClearCheckboxGroup(['a'], true)).toBe(true);
    expect(canClearCheckboxGroup(['a'], true, 0)).toBe(true);
    expect(canClearCheckboxGroup([], false)).toBe(false);
    expect(canClearCheckboxGroup('a', false)).toBe(false);
  });
  it('formats imported JSON types distinctly, including the empty string', () => {
    expect(choiceValueText(undefined)).toBeUndefined();
    expect(choiceValueText('')).toBe('""');
    expect(choiceValueText('retired')).toBe('"retired"');
    expect(choiceValueText(null)).toBe('null');
    expect(choiceValueText(false)).toBe('false');
    expect(choiceValueText({ a: 1 })).toBe('{"a":1}');
    expect(choiceValueText(Symbol('x'))).toBe('Symbol(x)');
    const circular: { self?: unknown } = {};
    circular.self = circular;
    expect(choiceValueText(circular)).toBe('[object Object]');
  });
});
