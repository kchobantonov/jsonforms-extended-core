import { expect, it } from 'vite-plus/test';
import {
  createEditorLanguageResolver,
  createTemporalBoundsResolver,
  getJsonContentSchema,
  resolveCompositeSummary,
  type TemporalPrecision,
} from '../../src/index.js';

it('uses explicit JSON language settings before content annotations', () => {
  const resolve = createEditorLanguageResolver(
    (data, key) => ({ ...(data as object) } as Record<string, unknown>)[key],
  );
  const schema = {
    type: 'string',
    contentMediaType: 'application/json',
    contentSchema: false,
  };
  expect(resolve({ format: 'code' }, {}, schema)).toBe('json');
  expect(resolve({ format: 'code', language: 'css' }, {}, schema)).toBe('css');
  expect(
    resolve(
      { ':language': 'preferred', language: 'css' },
      { preferred: 'yaml' },
      schema,
    ),
  ).toBe('yaml');
  expect(resolve({ format: 'code', ':language': 'missing' }, {}, schema)).toBe(
    'plaintext',
  );
  expect(getJsonContentSchema(schema)).toBe(false);
  expect(
    getJsonContentSchema({ ...schema, contentSchema: ['invalid'] }),
  ).toBeUndefined();
  expect(
    getJsonContentSchema({ ...schema, contentEncoding: 'base64' }),
  ).toBeUndefined();
});

class DatePoint {
  static units = { day: 86400000, minute: 60000, second: 1000 };

  constructor(readonly ms: number) {}

  year(year: number) {
    const date = new Date(this.ms);
    return new DatePoint(date.setUTCFullYear(year));
  }
  month(month: number) {
    const date = new Date(this.ms);
    return new DatePoint(date.setUTCMonth(month));
  }
  date(day: number) {
    const date = new Date(this.ms);
    return new DatePoint(date.setUTCDate(day));
  }
  startOf(unit: TemporalPrecision) {
    const size = DatePoint.units[unit];
    return new DatePoint(Math.floor(this.ms / size) * size);
  }
  add(value: number, unit: TemporalPrecision) {
    return new DatePoint(this.ms + value * DatePoint.units[unit]);
  }
  subtract(value: number, unit: TemporalPrecision) {
    return this.add(-value, unit);
  }
  isBefore(other: DatePoint) {
    return this.ms < other.ms;
  }
  isAfter(other: DatePoint) {
    return this.ms > other.ms;
  }
  isSame(other: DatePoint) {
    return this.ms === other.ms;
  }
}

it('rounds inclusive and exclusive bounds to selectable units and handles a disjoint day', () => {
  const resolve = createTemporalBoundsResolver(
    (text: string) =>
      Number.isFinite(Date.parse(text))
        ? new DatePoint(Date.parse(text))
        : undefined,
    () => new DatePoint(Date.parse('2000-01-01T00:00:00Z')),
  );
  const picked = resolve(
    {
      formatMinimum: '2026-04-01T09:00:01Z',
      formatExclusiveMinimum: '2026-04-01T09:01:00Z',
      formatExclusiveMaximum: '2026-04-01T09:05:00Z',
      formatMaximum: 'invalid',
    },
    [],
    'minute',
  );
  expect(picked.min?.ms).toBe(Date.parse('2026-04-01T09:02:00Z'));
  expect(picked.max?.ms).toBe(Date.parse('2026-04-01T09:04:00Z'));
  expect(picked.empty).toBe(false);
  expect(
    resolve(
      { formatExclusiveMinimum: '2026-04-01T23:59:59Z' },
      [],
      'second',
      true,
    ).empty,
  ).toBe(true);
  expect(
    resolve(
      { formatExclusiveMaximum: '2026-04-01T00:00:00Z' },
      [],
      'minute',
      true,
    ).empty,
  ).toBe(true);
});

it('uses literal summary paths and localizes generated descriptions and counts', () => {
  const message = (key: string) =>
    ({
      'composite.summary.more': 'and {count} more',
      'composite.summary.item': '{count} item',
      'composite.summary.unspecified': '{label} not set',
    })[key] ?? key;
  const path = '#/properties/photo~1~0.name';
  const label = () => 'Photo';
  const datum = { 'photo/~.name': 'Atlas' };
  expect(
    resolveCompositeSummary(datum, path, undefined, message, label),
  ).toEqual({
    text: 'Atlas',
    generated: false,
  });
  expect(
    resolveCompositeSummary(
      [datum, datum, {}],
      path,
      undefined,
      message,
      label,
    ),
  ).toEqual({
    text: 'Atlas, Atlas and 1 more',
    generated: false,
  });
  expect(
    resolveCompositeSummary([{}], path, undefined, message, label),
  ).toEqual({ text: '1 item', generated: true });
  expect(
    resolveCompositeSummary({ other: true }, path, undefined, message, label),
  ).toEqual({
    text: 'Photo not set',
    generated: true,
  });
  expect(
    resolveCompositeSummary(false, path, undefined, message, label),
  ).toEqual({
    text: 'false',
    generated: false,
  });
});
