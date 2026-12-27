import { expect, it } from 'vite-plus/test';
import { createImageViewResolver } from '../../src/index.js';

const resolve = createImageViewResolver<Record<string, unknown>>(
  (data) => data,
);
const element = {
  type: 'ImageView',
  scope: '#/properties/image',
  alt: '',
} as const;
const schema = {
  type: 'object',
  properties: { image: { type: ['string', 'null'] } },
};
const input = { schema, data: { image: '/scoped.png' } };

it('applies one URL policy and gives an explicit source priority over scope', () => {
  expect(resolve(element, input).src).toBe('/scoped.png');
  expect(resolve({ ...element, src: '/explicit.png' }, input).src).toBe(
    '/explicit.png',
  );
  expect(resolve({ ...element, src: '' }, input).src).toBeUndefined();
  expect(resolve({ ...element, src: 42 }, input)).toMatchObject({
    diagnostics: [{ code: 'image.nonStringSource' }],
  });
  expect(
    resolve({ ...element, src: 'javascript:alert(1)' }, input),
  ).toMatchObject({
    diagnostics: [{ code: 'image.urlRefused' }],
  });
  expect(
    resolve({ type: 'ImageView' }, input).diagnostics.map(({ code }) => code),
  ).toEqual(['image.missingAlt', 'image.noSource']);
});

it('uses literal JSON Pointer members and preserves boolean schema constraints', () => {
  const authored = { ...element, scope: '#/properties/a~1b~0~0/properties/' };
  const scoped = {
    schema: {
      type: 'object',
      properties: { 'a/b~~': { properties: { '': true } } },
    },
    data: { 'current.row': { 'a/b~~': { '': '/photo.png' } } },
    pathSegments: ['current.row'],
  };
  expect(resolve(authored, scoped).src).toBe('/photo.png');
  expect(
    resolve(element, {
      schema: { properties: { image: false } },
      data: { image: 'url' },
    }).diagnostics,
  ).toMatchObject([
    { code: 'image.scopeNotString', values: { scope: '#/properties/image' } },
  ]);
  expect(
    resolve(element, { ...input, data: { image: null } }).diagnostics,
  ).toEqual([]);
  expect(
    resolve(element, { ...input, data: { image: ['x'] } }).diagnostics,
  ).toMatchObject([
    {
      code: 'image.nonStringSource',
      values: { scope: '#/properties/image', type: 'object' },
    },
  ]);
});
