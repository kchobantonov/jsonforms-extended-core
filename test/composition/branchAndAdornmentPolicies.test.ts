import { expect, it } from 'vite-plus/test';
import {
  branchChangeData,
  clearedBranchValue,
  compositionViewIndex,
  discardedByBranchChange,
  isUnselectedBranchValue,
  normalizeInputAdornments,
  supportsInputAdornments,
} from '../../src/index.js';

it('preserves only enclosing members, including literal keys, when switching branches', () => {
  const data = { ['__proto__']: { name: 'Ada' }, id: 4, old: 'previous' };
  const schema = { properties: { ['__proto__']: {}, id: {}, absent: {} } };
  const next = branchChangeData(data, { id: 0, fresh: true }, schema);
  expect(next).toEqual({ ['__proto__']: { name: 'Ada' }, id: 4, fresh: true });
  expect(Object.getPrototypeOf(next)).toBe(Object.prototype);
  expect(discardedByBranchChange(data, schema)).toEqual({ old: 'previous' });
  expect(discardedByBranchChange(data, undefined)).toEqual(data);
  expect(branchChangeData(data, undefined, schema)).toEqual({
    ['__proto__']: { name: 'Ada' },
    id: 4,
  });
  expect(branchChangeData(data, 2, schema)).toBe(2);
});

it('excludes fixed distinct discriminators and keeps other candidate data', () => {
  const schema = {
    oneOf: [
      {
        properties: {
          role: { const: 'staff' },
          same: { const: true },
          object: { const: {} },
        },
      },
      {
        properties: {
          role: { const: 'guest' },
          same: { const: true },
          object: { const: { a: 1 } },
        },
      },
    ],
  };
  const data = { role: 'staff', same: true, object: {}, name: 'Ada' };
  expect(discardedByBranchChange(data, schema, true)).toEqual({
    same: true,
    object: {},
    name: 'Ada',
  });
  expect(discardedByBranchChange({ role: 'invalid' }, schema, true)).toEqual({
    role: 'invalid',
  });
  expect(discardedByBranchChange('staff', schema)).toBe('staff');
  expect(clearedBranchValue(true, [{ type: 'object' }])).toEqual({});
  expect(clearedBranchValue(true, [{ type: 'string' }])).toBeUndefined();
  expect(compositionViewIndex(8, 2, 3)).toBe(2);
  expect(compositionViewIndex(1, 2, 3)).toBe(1);
  expect(compositionViewIndex(undefined, -1, 3)).toBe(0);
  expect(isUnselectedBranchValue({}, undefined)).toBe(true);
  expect(isUnselectedBranchValue({}, 1)).toBe(false);
});

it('retains authored accessible adornments and excludes unsupported editors', () => {
  const text = { kind: 'text', text: 'kg' };
  const icon = { kind: 'icon', icon: 'schedule', label: 'Schedule' };
  const decorative = { kind: 'icon', icon: 'account', decorative: true };
  expect(normalizeInputAdornments('kg')).toEqual([text]);
  expect(
    normalizeInputAdornments([
      text,
      icon,
      decorative,
      { kind: 'icon', icon: 'lock' },
      'ignored',
    ]),
  ).toEqual([text, icon, decorative]);
  expect(supportsInputAdornments({ type: 'number' }, {})).toBe(true);
  expect(supportsInputAdornments({ type: 'boolean' }, {})).toBe(false);
  expect(
    supportsInputAdornments({ type: 'string', contentEncoding: 'base64' }, {}),
  ).toBe(false);
  expect(supportsInputAdornments({ type: 'string' }, { variant: 'otp' })).toBe(
    false,
  );
});

it('writes the selected branch constant and clears a known enclosing discriminator', () => {
  const collect = { properties: { method: { const: 'collect' } } };
  const post = { properties: { method: { const: 'post' } } };
  const schema = {
    properties: { method: {}, name: {} },
    oneOf: [collect, post],
  };
  const original = {
    method: 'collect',
    name: 'Alex',
    collectionPoint: 'Reception',
  };
  const switched = branchChangeData(original, {}, schema, post);
  expect(switched).toEqual({ method: 'post', name: 'Alex' });
  expect(branchChangeData(switched, undefined, schema, null)).toEqual({
    name: 'Alex',
  });
});
