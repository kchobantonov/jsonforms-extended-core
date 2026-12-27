import { expect, it } from 'vite-plus/test';
import {
  resourceDeclarations,
  resourceRequest,
} from '../../src/resources/declarations.js';
import { resolveResourcePresentation } from '../../src/resources/presentation.js';
import type { DynamicUiEnvironment } from '../../src/dynamic/types.js';

const environment = { data: { team: 'Design' }, path: 'team' };
const rejectExpression = () => {
  throw Error('Unexpected expression');
};

it('resolves declared resource inputs against the correct form occurrence', () => {
  const entries = resourceDeclarations({
    $resources: {
      roster: {
        source: 'directory',
        params: { team: { bind: 'data.team' }, page: 2 },
      },
    },
  });
  expect(resourceRequest(entries[0], environment, rejectExpression)).toEqual({
    source: 'directory',
    params: { team: 'Design', page: 2 },
    origin: { path: 'team', alias: 'roster' },
  });
  expect(resourceDeclarations({ $resources: [] })).toEqual([]);
  expect(() =>
    resourceRequest(
      { alias: '', declaration: {} },
      environment,
      rejectExpression,
    ),
  ).toThrow();
  expect(() =>
    resourceRequest(
      { alias: 'a', declaration: { source: ' ' } },
      environment,
      rejectExpression,
    ),
  ).toThrow();
  const sourceAccessor = {
    get source() {
      throw Error('Accessor must not run');
    },
  };
  expect(() =>
    resourceRequest(
      { alias: 'a', declaration: sourceAccessor },
      environment,
      rejectExpression,
    ),
  ).toThrow('invalid resource declaration');
  expect(
    resourceDeclarations({
      $resources: {
        get directory() {
          throw Error('Accessor must not run');
        },
      },
    }),
  ).toEqual([{ alias: 'directory', declaration: undefined }]);
});

it('projects only targets approved by both the renderer and host', () => {
  const authored = {
    type: 'Control',
    options: { note: 'Authored', untouched: true },
    $dynamic: { options: { note: { bind: 'resources.roster.data' } } },
  };
  const selected = {
    type: 'Control',
    options: { note: 'Selected', untouched: true },
  };
  const target = {
    path: ['options', 'note'],
    validate: (value: unknown) => typeof value === 'string',
  };
  const input: DynamicUiEnvironment = {
    ...environment,
    resources: {
      roster: {
        status: 'success',
        data: 'Remote',
        hasData: true,
        isFetching: false,
        error: null,
      },
    },
  };
  const permitted = resolveResourcePresentation(
    authored,
    selected,
    input,
    [target],
    [target],
    rejectExpression,
  );
  expect(permitted.element.options).toEqual({
    note: 'Remote',
    untouched: true,
  });
  const blocked = resolveResourcePresentation(
    authored,
    selected,
    input,
    [target],
    [],
    rejectExpression,
  );
  expect(blocked.element).toBe(selected);
  const repeated = resolveResourcePresentation(
    authored,
    permitted.element,
    input,
    [target],
    [target],
    rejectExpression,
  );
  expect(repeated.element).toBe(permitted.element);
  expect(selected.options.note).toBe('Selected');
});

it('does not read supplied accessors while inspecting target paths', () => {
  const input = {
    type: 'Control',
    options: {
      get note() {
        throw Error('Accessor must not run');
      },
    },
  };
  const target = { path: ['options', 'note'], validate: () => true };
  const selected = { type: 'Control' };
  expect(
    resolveResourcePresentation(
      input,
      selected,
      environment,
      [target],
      [target],
      rejectExpression,
    ).element,
  ).toBe(selected);
});
