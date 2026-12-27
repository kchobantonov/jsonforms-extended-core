import { expect, it, vi } from 'vite-plus/test';
import {
  allowsResourceTarget,
  containsResourceDeclaration,
  preservesResourceDeclarations,
  resourceChoiceTargets,
  resourceInteractionChoiceTargets,
  usesResourceDependency,
  type ResourceJson,
} from '../../src/index.js';

it('detects direct, conditional and nested resource dependencies while preserving literal data', () => {
  expect(usesResourceDependency({ bind: 'resources.users.data' })).toBe(true);
  expect(
    usesResourceDependency({
      when: { expression: 'context.resources.users.hasData' },
      overlay: { options: { items: [] } },
    }),
  ).toBe(true);
  expect(
    usesResourceDependency([{ label: { template: '{resources.users.data}' } }]),
  ).toBe(true);
  expect(
    usesResourceDependency({ literal: { bind: 'resources.users.data' } }),
  ).toBe(false);
  expect(usesResourceDependency({ bind: 'data.user' })).toBe(false);
  expect(usesResourceDependency('resources.users.data')).toBe(false);
  expect(usesResourceDependency(() => null, true)).toBe(true);
  expect(usesResourceDependency(() => null)).toBe(false);
  const cyclic: { self?: unknown } = {};
  cyclic.self = cyclic;
  expect(usesResourceDependency(cyclic, true)).toBe(true);
});

it('rejects mutation or replacement of resource declarations through any aggregate', () => {
  const element = {
    type: 'Control',
    $resources: { users: { source: 'directory.users' } },
  };
  expect(containsResourceDeclaration([element])).toBe(true);
  expect(preservesResourceDeclarations(['elements'], [element], [])).toBe(
    false,
  );
  expect(preservesResourceDeclarations(['elements'], [], [element])).toBe(
    false,
  );
  expect(
    preservesResourceDeclarations(
      ['options', '$resourceActions'],
      undefined,
      {},
    ),
  ).toBe(false);
  expect(
    preservesResourceDeclarations(['options', 'loading'], false, true),
  ).toBe(true);
  expect(
    preservesResourceDeclarations(
      ['elements'],
      [{ type: 'Label' }],
      [{ type: 'Label' }],
    ),
  ).toBe(true);
});

it('requires both exact typed approvals and rejects structural and policy targets even if advertised', () => {
  const renderer = [{ path: ['options', 'items'], validate: Array.isArray }];
  const host = [
    {
      path: ['options', 'items'],
      validate: (value: unknown) => Array.isArray(value) && value.length < 2,
    },
  ];
  expect(allowsResourceTarget(['options', 'items'], [], renderer, host)).toBe(
    true,
  );
  expect(allowsResourceTarget(['options', 'items'], null, renderer, host)).toBe(
    false,
  );
  expect(
    allowsResourceTarget(['options', 'items'], [1, 2], renderer, host),
  ).toBe(false);
  expect(allowsResourceTarget(['options', 'items'], [], renderer, [])).toBe(
    false,
  );
  expect(
    allowsResourceTarget(['options', 'items', '0'], null, renderer, host),
  ).toBe(false);
  for (const path of [
    ['options'],
    ['type'],
    ['options', 'format'],
    ['options', 'detail'],
    ['elements'],
    ['options', 'restrict'],
  ]) {
    const target = { path, validate: vi.fn(() => true) };
    expect(allowsResourceTarget(path, null, [target], [target])).toBe(false);
    expect(target.validate).not.toHaveBeenCalled();
  }
  const throws = {
    path: ['options', 'items'],
    validate: () => {
      throw Error('private information');
    },
  };
  expect(
    allowsResourceTarget(['options', 'items'], [], renderer, [throws]),
  ).toBe(false);
});

it('validates resource picker values and exposes paging targets only for interactive pickers', () => {
  const accepts = (
    option: string,
    value: ResourceJson,
    targets = resourceInteractionChoiceTargets,
  ) => allowsResourceTarget(['options', option], value, targets, targets);

  expect(accepts('items', [])).toBe(true);
  expect(accepts('items', [{ label: 'Alex', value: 'u1' }])).toBe(true);
  expect(
    accepts('items', [
      { label: 'Alex', value: 'u1' },
      { label: 'Other', value: 'u1' },
    ]),
  ).toBe(false);
  expect(accepts('items', [{ label: 4, value: 'u1' }])).toBe(false);
  expect(accepts('items', [{ label: 'Alex', value: 4 }])).toBe(false);
  expect(accepts('items', [{ label: 'Alex', value: 'u1', extra: true }])).toBe(
    false,
  );
  expect(accepts('items', [null])).toBe(false);
  expect(accepts('items', null)).toBe(false);
  expect(accepts('loading', true)).toBe(true);
  expect(accepts('loading', 'true')).toBe(false);
  expect(accepts('error', null)).toBe(true);
  expect(accepts('error', { message: 'Unavailable' })).toBe(true);
  expect(accepts('error', { message: 'Unavailable', code: 'offline' })).toBe(
    true,
  );
  expect(accepts('error', { message: 'Unavailable', code: 4 })).toBe(false);
  expect(accepts('error', { message: 'Unavailable', other: true })).toBe(false);
  expect(accepts('error', { code: 'offline' })).toBe(false);
  expect(accepts('error', [])).toBe(false);
  expect(accepts('error', 'Unavailable')).toBe(false);
  expect(accepts('hasMore', true, resourceChoiceTargets)).toBe(false);
  expect(accepts('hasMore', true)).toBe(true);
  expect(accepts('hasMore', 1)).toBe(false);
  expect(accepts('isLoadingMore', false)).toBe(true);
  expect(accepts('isLoadingMore', null)).toBe(false);
  expect(accepts('total', null)).toBe(true);
  expect(accepts('total', 0)).toBe(true);
  expect(accepts('total', -1)).toBe(false);
  expect(accepts('total', 1.5)).toBe(false);
  expect(accepts('total', '1')).toBe(false);
});
