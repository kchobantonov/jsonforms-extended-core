import { expect, it } from 'vite-plus/test';
import { dynamicPath, renderDynamicPathTemplate } from '../../src/index.js';

const data = {
  'a.b': [{ 'a}b': 'first', "author's": 'Kim' }],
  count: 0,
  active: false,
};
const roots = { data, inherited: Object.create({ name: 'ancestor' }) };

it('resolves exact own members, dense array indices and string or array lengths', () => {
  expect(dynamicPath('data["a.b"][0]["a}b"]', roots)).toBe('first');
  expect(dynamicPath("data['a.b'][0]['author\\'s']", roots)).toBe('Kim');
  expect(dynamicPath('data["a.b"].length', roots)).toBe(1);
  expect(dynamicPath('data["a.b"][0]["a}b"].length', roots)).toBe(5);
  expect(dynamicPath('data.missing.child', roots)).toBeUndefined();
  expect(dynamicPath('data.count.child', roots)).toBeUndefined();
  expect(dynamicPath('inherited.name', roots)).toBeUndefined();
});

it.each(['data..count', 'data["count"', '1data', 'data count'])(
  'rejects malformed paths %s',
  (path) => expect(() => dynamicPath(path, roots)).toThrow('invalid path'),
);

it('keeps quoted delimiters and scalar values distinct while expanding literal text', () => {
  expect(
    renderDynamicPathTemplate(
      '{{status}} {data["a.b"][0]["a}b"]} {data.count} {data.active}',
      roots,
    ),
  ).toBe('{status} first 0 false');
  expect(() => renderDynamicPathTemplate('{data.missing}', roots)).toThrow(
    'unresolved template path',
  );
  expect(() => renderDynamicPathTemplate('{data}', roots)).toThrow(
    'unresolved template path',
  );
  expect(() => renderDynamicPathTemplate('{data.count', roots)).toThrow(
    'unclosed template path',
  );
});

it('encodes component substitutions while preserving a whole URL', () => {
  const roots = {
    data: {
      asset: 'front & side',
      url: 'https://example.org/a?x=1',
      parent: '..',
    },
  };
  expect(
    renderDynamicPathTemplate('/assets/{data.asset}.svg', roots, true),
  ).toBe('/assets/front%20%26%20side.svg');
  expect(renderDynamicPathTemplate('{data.url}', roots, true)).toBe(
    roots.data.url,
  );
  expect(() =>
    renderDynamicPathTemplate('/assets/{data.parent}/icon.svg', roots, true),
  ).toThrow('unsafe URL path component');
});
