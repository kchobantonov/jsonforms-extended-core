import { expect, it } from 'vite-plus/test';
import { resolveScopeSchema, scopeDataSegments } from '../../src/index.js';

it('preserves literal slash, tilde, and empty field names through composition scopes', () => {
  expect(
    scopeDataSegments('#/oneOf/0/then/properties/a~1b~0~0/properties/'),
  ).toEqual(['a/b~~', '']);
  expect(scopeDataSegments('#')).toEqual([]);
});

it('resolves literal local references, boolean fields, and cyclic branches', () => {
  const root = {
    $defs: { 'a/b~~': { properties: { '': false } } },
    oneOf: [{ $ref: '#' }, { $ref: '#/$defs/a~1b~0~0' }],
  };
  expect(resolveScopeSchema(root, '#/properties/', root)).toBe(false);
  expect(
    resolveScopeSchema(root, '#/properties/missing', root),
  ).toBeUndefined();
});
