import { expect, it } from 'vite-plus/test';
import {
  createLayoutContextRegistry,
  hasGroupValue,
  isPlainRecord,
} from '../../src/index.js';

it('keeps layout state associated with the owning form', () => {
  const lookup = createLayoutContextRegistry();
  const form = {};
  const context = lookup(form);
  expect(lookup(form)).toBe(context);
  expect(lookup({})).not.toBe(context);
});

it('counts false and zero, and ignores blank nested containers', () => {
  expect(hasGroupValue([{ value: 0 }])).toBe(true);
  expect(hasGroupValue({ value: false })).toBe(true);
  expect(hasGroupValue({ value: ['  ', {}, []] })).toBe(false);
  expect(hasGroupValue(null)).toBe(false);
  expect(isPlainRecord(Object.create(null))).toBe(true);
  expect(isPlainRecord([])).toBe(false);
  expect(isPlainRecord(new Date())).toBe(false);
});
