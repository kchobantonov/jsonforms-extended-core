import { describe, expect, it } from 'vite-plus/test';
import { resolveBooleanOption } from '../../src/index.js';

describe('authored boolean option precedence', () => {
  it('keeps the host setting when the local value has the wrong JSON type', () => {
    expect(resolveBooleanOption('false', true, false)).toBe(true);
    expect(resolveBooleanOption('true', false, true)).toBe(false);
  });

  it('uses an explicit local setting and falls back when neither is typed', () => {
    expect(resolveBooleanOption(false, true, true)).toBe(false);
    expect(resolveBooleanOption(true, false, false)).toBe(true);
    expect(resolveBooleanOption(undefined, null, false)).toBe(false);
    expect(resolveBooleanOption('false', {}, true)).toBe(true);
  });
});
