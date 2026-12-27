import { expect, it } from 'vite-plus/test';
import suite from '../fixtures/icu.json' with { type: 'json' };
import {
  compileIcuMessage,
  createProfiledCatalogLookup,
  ICU_PROFILE,
  IcuMessageError,
  type IcuLookupDiagnostic,
} from '../../src/icu/index.js';

it.each(suite.cases)(
  '$id: formats the published typed cases',
  ({ pattern, locale, requestedLocale, inputs, expected }) => {
    const message = compileIcuMessage(pattern);
    expect(
      inputs.map((args) => message.format(args, locale, requestedLocale)),
    ).toEqual(expected);
  },
);
it.each(suite.reject)(
  '$id: rejects the published invalid pattern or arguments',
  ({ pattern, args }) => {
    expect(() => compileIcuMessage(pattern).format(args, 'en')).toThrow(
      IcuMessageError,
    );
  },
);

it('uses the catalog locale for grammar and requested locale for numbers', () => {
  const message = compileIcuMessage(
    '{count, plural, one {# error} other {# errors}}',
  );
  expect(message.format({ count: 1200 }, 'en', 'de')).toBe('1.200 errors');
  expect(message.format({ count: 0 }, 'en', 'fr-CA')).toBe('0 errors');
});

it('validates declared types across all branches before formatting', () => {
  const pattern =
    '{kind, select, active {{count, plural, other {#}}} other {None}}';
  const contract = { kind: 'string', count: 'count' } as const;
  const compiled = compileIcuMessage(pattern, contract);
  expect(compiled.arguments).toEqual(contract);
  expect(compiled.format({ kind: 'closed' }, 'en')).toBe('None');
  expect(() => compiled.format({ kind: 'active' }, 'en')).toThrow(
    'invalid-argument',
  );
  expect(() => compileIcuMessage(pattern, { kind: 'string' })).toThrow(
    'invalid-argument',
  );
  expect(() => compileIcuMessage('{count} {count, plural, other {#}}')).toThrow(
    'invalid-argument',
  );
});

it.each([
  '{value, number}',
  '{value, date}',
  '{value, time}',
  '{count, selectordinal, other {#}}',
  '{count, plural, offset:1 other {#}}',
  '{count, plural, =-1 {negative} other {#}}',
  '{count, plural, =9007199254740992 {large} other {#}}',
])('rejects unsupported constructs %s', (pattern) => {
  expect(() => compileIcuMessage(pattern)).toThrow(IcuMessageError);
});

it.each([-1, 1.5, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1, '2', null])(
  'rejects invalid plural count %s',
  (count) => {
    expect(() =>
      compileIcuMessage('{count, plural, other {#}}').format({ count }, 'en'),
    ).toThrow('invalid-argument');
  },
);

it('treats quoted braces, apostrophes, and tag-shaped content as plain text', () => {
  const compiled = compileIcuMessage("'{name}' '' <b>{name}</b>");
  expect(compiled.format({ name: '{data.secret}' }, 'en')).toBe(
    "{name} ' <b>{data.secret}</b>",
  );
});

it('does not invoke inherited or accessor arguments, and keeps hostile selector names literal', () => {
  const compiled = compileIcuMessage('{name}');
  expect(() =>
    compiled.format(Object.create({ name: 'hidden' }), 'en'),
  ).toThrow('invalid-argument');
  const args = Object.defineProperty({}, 'name', {
    get() {
      throw Error('unexpected getter');
    },
  });
  expect(() => compiled.format(args, 'en')).toThrow('invalid-argument');
  expect(
    compileIcuMessage('{kind, select, other {Fallback}}').format(
      { kind: 'constructor' },
      'en',
    ),
  ).toBe('Fallback');
});

it('limits pattern size, nesting, AST work, output and invalid locales', () => {
  expect(() => compileIcuMessage('x'.repeat(8193))).toThrow('limit-exceeded');
  let nested = 'end';
  for (let i = 0; i < 17; i++) nested = `{a, select, other {${nested}}}`;
  expect(() => compileIcuMessage(nested)).toThrow('limit-exceeded');
  expect(() => compileIcuMessage('{x}'.repeat(1025))).toThrow('limit-exceeded');
  const compiled = compileIcuMessage('{value}');
  expect(() => compiled.format({ value: 'x'.repeat(65537) }, 'en')).toThrow(
    'limit-exceeded',
  );
  expect(() => compiled.format({ value: 'a' }, 'bad--tag')).toThrow(
    'invalid-locale',
  );
});

it('skips rejected entries within the same locale before falling back to another language or dialect', () => {
  const diagnostics: IcuLookupDiagnostic[] = [];
  const lookup = createProfiledCatalogLookup(
    [
      [
        {
          locale: 'fr-CA',
          profile: ICU_PROFILE,
          messages: { review: '{count, plural, one {A}}' },
        },
        { locale: 'en', messages: { review: 'English form' } },
      ],
      [
        {
          locale: 'fr-CA',
          profile: 'unknown',
          messages: { review: 'Never parse' },
        },
        {
          locale: 'fr',
          profile: ICU_PROFILE,
          messages: {
            review: '{count, plural, one {# choix} other {# choix}}',
          },
        },
      ],
    ],
    (item) => diagnostics.push(item),
  );
  const expected = {
    text: '2 choix',
    locale: 'fr',
    source: 1,
    formatted: true,
  };
  expect(lookup('review', 'fr-CA', { count: 2 })).toEqual(expected);
  expect(lookup('review', 'fr-CA', { count: 2 })).toEqual(expected);
  expect(diagnostics).toEqual([
    { key: 'review', locale: 'fr-ca', reason: 'invalid-pattern' },
    { key: 'review', locale: 'fr-ca', reason: 'unknown-profile' },
  ]);
  expect(lookup('review', 'fr-CA', { count: '2' })).toEqual({
    text: 'English form',
    locale: 'en',
    source: 0,
    formatted: false,
  });
  expect(diagnostics.at(-1)).toEqual({
    key: 'review',
    locale: 'fr',
    reason: 'invalid-argument',
  });
  expect(lookup('missing', 'fr-CA', {})).toBeUndefined();
});

it('keeps ICU and ordinary entries distinct and respects a contract and cache bound', () => {
  const messages = Object.fromEntries(
    Array.from({ length: 130 }, (_, i) => [`key${i}`, `Message ${i}: {name}`]),
  );
  const lookup = createProfiledCatalogLookup([
    [
      { locale: 'en', profile: ICU_PROFILE, messages },
      { locale: 'fr', messages: { ordinary: '{data.name}' } },
    ],
  ]);
  for (let i = 0; i < 130; i++)
    expect(lookup(`key${i}`, 'en', { name: 'Ada' })?.text).toBe(
      `Message ${i}: Ada`,
    );
  expect(
    lookup('key0', 'en', { name: 'A' }, 'en', { name: 'string' })?.text,
  ).toBe('Message 0: A');
  expect(
    lookup('key0', 'en', { name: 'A' }, 'en', { name: 'count' }),
  ).toBeUndefined();
  expect(lookup('ordinary', 'fr', {})).toEqual({
    text: '{data.name}',
    locale: 'fr',
    source: 0,
    formatted: false,
  });
});
