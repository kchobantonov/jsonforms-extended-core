import { Environment, type EnvironmentOptions } from '@marcbachmann/cel-js';
import { expect, it } from 'vite-plus/test';
import { createCelTextAdapter } from '../../src/index.js';

const evaluator = createCelTextAdapter(
  (options?: EnvironmentOptions) => new Environment(options),
);

it('registers string encoding and both numeric overloads with the form locale', () => {
  expect(
    evaluator.evaluateWith(
      'encodeUriComponent(value)',
      { value: 'a/b?x=1&y=#frag' },
      'en',
    ),
  ).toBe('a%2Fb%3Fx%3D1%26y%3D%23frag');
  expect(evaluator.evaluateWith('number(1234, 2)', {}, 'de')).toBe('1.234,00');
  expect(
    evaluator.evaluateWith('number(value, 2)', { value: 1234.5 }, 'de'),
  ).toBe('1.234,50');
  expect(evaluator.evaluateWith('percent(1)', {}, 'en')).toBe('100%');
  expect(evaluator.evaluateWith('currency(100, "EUR")', {}, 'en')).toBe(
    new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR' }).format(
      100,
    ),
  );
  expect(evaluator.buildEnvironment('en').evaluate('number(12)')).toBe('12');
});

it('keeps a calendar date and clock-only text independent of the viewer time zone', () => {
  const day = evaluator.evaluateWith(
    'date(value)',
    { value: '2026-10-01' },
    'en',
  );
  expect(day).toBe(
    new Intl.DateTimeFormat('en', {
      dateStyle: 'medium',
      timeZone: 'UTC',
    }).format(new Date('2026-10-01T00:00Z')),
  );
  const clock = evaluator.evaluateWith(
    'time(value)',
    { value: '14:30:00' },
    'en',
  );
  expect(clock).toBe(
    new Intl.DateTimeFormat('en', {
      timeStyle: 'short',
      timeZone: 'UTC',
    }).format(new Date('1970-01-01T14:30Z')),
  );
  const instant = new Date('2026-10-01T14:30:00+02:00');
  expect(
    evaluator.evaluateWith('dateTime(value)', { value: instant }, 'en'),
  ).toBe(
    new Intl.DateTimeFormat('en', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(instant),
  );
  expect(() =>
    evaluator.evaluateWith('date(value)', { value: 'unrecognized' }, 'en'),
  ).toThrow();
});

it('keeps form translators separate even when they share a locale', () => {
  expect(
    evaluator.evaluateWith('translate("region")', {}, 'en', () => 'First area'),
  ).toBe('First area');
  expect(
    evaluator.evaluateWith(
      'translate("region", "Default area")',
      {},
      'en',
      () => undefined,
    ),
  ).toBe('Default area');
  expect(
    evaluator.evaluateWith(
      'translate("region")',
      {},
      'en',
      () => 'Second area',
    ),
  ).toBe('Second area');
  expect(() =>
    evaluator.evaluateWith('translate("region")', {}, 'en'),
  ).toThrow();
});

it('retains ordinary JSON property names and scopes reserved CEL parameter aliases', () => {
  expect(
    evaluator.evaluateWith(
      'data.constructor + data.sibling',
      {
        data: { constructor: 'Own ', sibling: 'value' },
      },
      'en',
    ),
  ).toBe('Own value');
  expect(
    evaluator.evaluateWith(
      'optional == null && string == "client"',
      {
        optional: null,
        string: 'client',
      },
      'en',
    ),
  ).toBe(true);
  expect(
    evaluator.evaluateWith(
      'optional == null && __jsonforms_parameter_0 == null',
      {
        optional: null,
        __jsonforms_parameter_0: null,
      },
      'en',
    ),
  ).toBe(true);
});
