import { expect, it } from 'vite-plus/test';
import {
  dynamicDescriptorKey,
  projectDynamicEnvironment,
  referencedDynamicRoots,
} from '../../src/index.js';

it('projects only the referenced data roots and omits private framework config', () => {
  const data = { names: [{ label: 'West' }] };
  const config = {
    dense: true,
    get jsonformsExtended() {
      throw Error('Runtime config is private');
    },
  };
  const descriptor = {
    label: { template: '{data.names[0].label}' },
    options: { dense: { bind: 'config.dense' } },
    ignored: { literal: { expression: 'event' } },
    $dynamic: { bind: 'external' },
  };
  expect([...referencedDynamicRoots(descriptor)]).toEqual(['data', 'config']);
  const first = projectDynamicEnvironment(descriptor, {
    path: '',
    data,
    config,
  });
  const second = projectDynamicEnvironment(descriptor, {
    path: '',
    data,
    config,
  });
  expect(first).toEqual({ data, config: { dense: true } });
  expect(first.data).toBe(second.data);
  expect(first.config).toBe(second.config);
  expect(Object.isFrozen(first)).toBe(true);
  expect(Object.isFrozen((first.data as typeof data).names[0])).toBe(true);
});

it('exposes all available roots to trusted callbacks while skipping absent values', () => {
  expect(dynamicDescriptorKey({ bind: 'data' })).toBe('bind');
  expect(
    dynamicDescriptorKey({ bind: 'data', label: 'Extra' }),
  ).toBeUndefined();
  const descriptor = [{ overlay: { label: () => 'Label' } }];
  expect(
    projectDynamicEnvironment(descriptor, {
      path: 'owner',
      data: null,
      value: 1,
    }),
  ).toEqual({
    path: 'owner',
    data: null,
    value: 1,
  });
});

it('rejects getters, sparse arrays and cycles without reading their contents', () => {
  const descriptor = { bind: 'data' };
  const array = new Array<unknown>(2);
  Object.defineProperty(array, '0', {
    get() {
      throw Error('Getter ran');
    },
  });
  const cyclic: Record<string, unknown> = {};
  cyclic.child = cyclic;
  expect(() =>
    projectDynamicEnvironment(descriptor, { path: '', data: array }),
  ).toThrow('array contains a getter or hole');
  expect(() =>
    projectDynamicEnvironment(descriptor, { path: '', data: cyclic }),
  ).toThrow('cyclic environment');
});
