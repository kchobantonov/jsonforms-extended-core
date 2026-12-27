import { describe, expect, it } from 'vite-plus/test';
import {
  createTemporalTextParser,
  matchesTemporalText,
} from '../../src/temporal/text.js';
import { canCaptureSignature } from '../../src/signature/schema.js';

class Clock {
  constructor(readonly minutes: number) {}

  utc(): Clock {
    return this;
  }

  add(minutes: number): Clock {
    return new Clock(this.minutes + minutes);
  }

  format(pattern: string): string {
    const time =
      String(Math.floor(this.minutes / 60)).padStart(2, '0') +
      ':' +
      String(this.minutes % 60).padStart(2, '0');
    return pattern.replace('HH:mm', time).replace(/\[([^\]]*)\]/g, '$1');
  }
}

describe('temporal text round-trip', () => {
  const utc = new Clock(12 * 60);
  it.each([
    ['17:30+05:30', 'HH:mmZ', true],
    ['07:00-0500', 'HH:mmZZ', true],
    ['12:00Z', 'HH:mmZ', true],
    ['12:00', 'HH:mm', true],
    ['12:00+23:60', 'HH:mmZ', false],
    ['12:00+24:00', 'HH:mmZ', false],
    ['12:00+0000+0000', 'HH:mmZZZZ', false],
    ['12:00+typo', 'HH:mmZ', false],
  ])('checks %s against %s', (value, pattern, expected) => {
    expect(matchesTemporalText(value, pattern, utc)).toBe(expected);
    expect(utc.minutes).toBe(720);
  });

  it('allows a renderer to preserve its established year formatter', () => {
    expect(
      matchesTemporalText('year 0099', '[year] YYYY', utc, () => 'year 0099'),
    ).toBe(true);
  });
});

it('keeps file formats and encoded fields out of signature capture', () => {
  expect(canCaptureSignature({})).toBe(true);
  expect(canCaptureSignature({ format: 'uri' })).toBe(true);
  expect(canCaptureSignature({ format: 'byte' })).toBe(false);
  expect(canCaptureSignature({ format: 'binary' })).toBe(false);
  expect(canCaptureSignature({ contentEncoding: 'base64' })).toBe(false);
});

it('selects the first format the renderer can round-trip', () => {
  const parse = createTemporalTextParser((value, format) => {
    if (format === 'unsupported') return undefined;
    return matchesTemporalText(value, format, new Clock(720)) ? format : null;
  });
  expect(parse('12:00Z', ['unsupported', 'HH:mm', 'HH:mmZ'])).toBe('HH:mmZ');
  expect(parse('12:00', 'HH:mm')).toBe('HH:mm');
  expect(parse('12:00Z', 'HH:mm')).toBeNull();
  expect(parse(null, 'HH:mm')).toBeNull();
  expect(parse('', 'HH:mm')).toBeNull();
});
