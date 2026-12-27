import {
  Environment,
  parse,
  type EnvironmentOptions,
} from '@marcbachmann/cel-js';
import { expect, it, vi } from 'vite-plus/test';
import { createCelTextAdapter } from '../../src/cel/index.js';
import {
  createCelTemplateAdapter,
  encodedComponentCheck,
} from '../../src/cel/templateRendering.js';
import { splitTemplate } from '../../src/markup/template.js';

const { evaluateWith } = createCelTextAdapter(
  (options?: EnvironmentOptions) => new Environment(options),
);
const { renderTemplate, resolveTextParams } = createCelTemplateAdapter(
  evaluateWith,
  encodedComponentCheck(parse),
);

it('preserves typed parameters and interpolates authored literals', () => {
  const input = { data: { name: 'Ada', points: 2, ok: false } };
  const result = resolveTextParams(
    {
      quantity: '{data.points}',
      permission: '{data.ok}',
      label: '{{Title}} {data.name}',
      missing: '{data.missing}',
      value: 0,
    },
    input,
  );
  expect(result.params).toEqual({
    quantity: 2,
    permission: false,
    label: '{Title} Ada',
    missing: '',
    value: 0,
  });
  expect(result.failures).toEqual([]);
});

it('records escaped literal spans, parameter identity and explicit encoded components', () => {
  const escape = vi.fn((text: string) => '[' + text + ']');
  const result = renderTemplate(
    splitTemplate('Name {name}, as URL {encodeUriComponent(name)}'),
    { name: 'a/b' },
    { escape, trackParameters: true, trackLiterals: true },
  );
  expect(result.text).toBe('Name [a/b], as URL [a%2Fb]');
  expect(result.substitutions).toEqual([{ name: 'name', start: 5, end: 10 }]);
  expect(result.literals).toEqual([
    { start: 5, end: 10, value: 'a/b' },
    { start: 19, end: 26, value: 'a%2Fb', componentEncoded: true },
  ]);
  expect(escape.mock.calls).toHaveLength(2);
});

it('preserves an explicit parameter name when a failed expression contributes no text', () => {
  const invalid = resolveTextParams(
    { title: '{missing()}', line: 'Prefix {missing()}' },
    {},
  );
  expect(invalid.params).toEqual({ title: '', line: 'Prefix ' });
  expect(invalid.failures).toHaveLength(2);
  expect(invalid.failures[0]).toMatch(/^title: /);
  expect(invalid.failures[1]).toMatch(/^line: /);
  expect(renderTemplate(splitTemplate('{data.missing}'), { data: {} })).toEqual(
    { text: '', failures: [] },
  );
  expect(
    renderTemplate(splitTemplate('A {items}'), { items: [1] }).failures,
  ).toEqual(['items resolved to a list, which has no text form']);
});

it('explains a constructor-name diagnosis without invoking getters in the scope', () => {
  const failing = createCelTemplateAdapter(
    () => {
      throw Error('Unsupported type: object');
    },
    () => false,
  );
  const scope = { data: { entry: { constructor: 'ordinary property' } } };
  expect(
    failing.renderTemplate(splitTemplate('{data.entry}'), scope).failures[0],
  ).toMatch(/property named "constructor"/);
  const safe = Object.defineProperty({}, 'data', {
    get() {
      throw Error('The formatter must not inspect an accessor');
    },
  });
  expect(
    failing.renderTemplate(splitTemplate('{data}'), safe).failures,
  ).toEqual(['data: Unsupported type: object']);
});
