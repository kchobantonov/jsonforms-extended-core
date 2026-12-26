import { expect, it, vi } from 'vite-plus/test';
import {
  allowsResourceTarget,
  containsResourceDeclaration,
  preservesResourceDeclarations,
  usesResourceDependency,
} from '../src/index.js';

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
