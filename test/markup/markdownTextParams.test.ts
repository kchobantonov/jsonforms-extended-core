import MarkdownIt from 'markdown-it';
import { expect, it } from 'vite-plus/test';
import { markdownTextParams, textParamSpansEnabled } from '../../src/index.js';

it('annotates plain and nested Markdown tokens without changing their rendered output', () => {
  const parser = new MarkdownIt();
  const source = 'Hi **River** and `North`.';
  const tokens = parser.parse(source, {});
  const marker = markdownTextParams(source, tokens, parser, [
    {
      name: 'user',
      start: source.indexOf('River'),
      end: source.indexOf('River') + 5,
    },
    {
      name: 'office',
      start: source.indexOf('North'),
      end: source.indexOf('North') + 5,
    },
  ]);
  const inline =
    tokens.find((token) => token.type === 'inline')?.children ?? [];
  const river = inline.find((token) => token.content === 'River')!;
  const office = inline.find((token) => token.content === 'North')!;
  expect(marker?.get(river)).toEqual([{ name: 'user', start: 0, end: 5 }]);
  expect(marker?.get(office)).toEqual([{ name: 'office', start: 0, end: 5 }]);
  expect(parser.renderer.render(tokens, parser.options, {})).toBe(
    parser.render(source),
  );
});

it('keeps the original parsed link and only considers its visible text for annotation', () => {
  const parser = new MarkdownIt();
  const source = '[Read](https://demo.example/path)';
  const tokens = parser.parse(source, {});
  const pathIndex = source.indexOf('path');
  const annotations = markdownTextParams(source, tokens, parser, [
    { name: 'path', start: pathIndex, end: pathIndex + 4 },
  ]);
  const inline =
    tokens.find((token) => token.type === 'inline')?.children ?? [];
  expect(
    inline.find((token) => token.type === 'link_open')?.attrGet('href'),
  ).toBe('https://demo.example/path');
  expect(
    annotations?.get(inline.find((token) => token.type === 'text')!),
  ).toBeUndefined();
  expect(parser.renderer.render(tokens, parser.options, {})).toBe(
    parser.render(source),
  );
});

it('uses explicit local Boolean annotation policy before the namespaced host setting', () => {
  const host = { jsonformsExtended: { markup: { textParamSpans: true } } };
  expect(textParamSpansEnabled({ textParamSpans: false }, host)).toBe(false);
  expect(textParamSpansEnabled({ textParamSpans: true }, undefined)).toBe(true);
  expect(textParamSpansEnabled({ textParamSpans: 'disabled' }, host)).toBe(
    true,
  );
  expect(textParamSpansEnabled(undefined, undefined)).toBe(false);
});
