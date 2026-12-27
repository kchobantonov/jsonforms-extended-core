import { expect, it } from 'vite-plus/test';
import {
  buildNamespaceScope,
  buildTextScope,
  dynamicValuesEnabled,
  hasExpressions,
  looksLikeMustache,
  splitTemplate,
  wantsInterpolation,
} from '../../src/markup/template.js';

it('treats escaped braces, quoted braces and unterminated source independently', () => {
  expect(splitTemplate(`A {{literal}} {data["}"]} and {`)).toEqual([
    { kind: 'literal', text: 'A {literal} ' },
    { kind: 'expression', source: 'data["}"]' },
    { kind: 'literal', text: ' and {' },
  ]);
  const withEscape = String.raw`{data["\\"}"]} {{tag}}`;
  expect(hasExpressions(splitTemplate(withEscape))).toBe(true);
  expect(looksLikeMustache('{{data.name}}')).toBe(true);
  expect(looksLikeMustache('{{text with spaces}}')).toBe(false);
});

it('projects only declared text parameters and allows dynamic roots through the explicit flag', () => {
  expect(
    buildNamespaceScope({
      locale: 'bg',
      data: { name: 'Ada' },
      dynamicAllowed: false,
    }),
  ).toEqual({ locale: 'bg' });
  expect(buildNamespaceScope({ dynamicAllowed: true, item: 'a' })).toEqual({
    locale: 'en',
    data: {},
    item: 'a',
    config: {},
    context: {},
  });
  const params = { message: 'Visible' };
  expect(buildTextScope(params)).toEqual(params);
  expect(
    dynamicValuesEnabled({
      jsonformsExtended: { dynamicValues: { enabled: true } },
    }),
  ).toBe(true);
  expect(
    dynamicValuesEnabled({
      jsonformsExtended: { dynamicValues: { enabled: 'true' } },
    }),
  ).toBe(false);
  expect(wantsInterpolation({ interpolate: true })).toBe(true);
  expect(wantsInterpolation({ interpolate: 'true' })).toBe(false);
});
