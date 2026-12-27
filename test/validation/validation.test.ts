import {
  appendValidationPointer,
  displayableValidationErrors,
  selectValidationSummary,
  validationTargetPointer,
} from '../../src/validation/index.js';
import { expect, it, test } from 'vite-plus/test';
import { projectValidationError } from '../../src/index.js';

const diagnostic = Object.freeze({
  instancePath: '//a~1b~0c',
  keyword: 'minimum',
  schemaPath: '#/minimum',
  params: Object.freeze({ limit: 3 }),
  source: 'host',
});

it('preserves pointer boundaries and the original error across isolated roots', () => {
  const project = (pointer: string) =>
    projectValidationError(diagnostic, pointer, 'container');
  expect(project('')).toBe(diagnostic);
  expect(project('/')).toEqual({ ...diagnostic, instancePath: '/a~1b~0c' });
  expect(project('//a~1b~0c')).toEqual({ ...diagnostic, instancePath: '' });
  expect(project('//a~1b~0')).toBeUndefined();
  expect(project('/a~1b~0c')).toBeUndefined();
  expect(project('/')?.params).toBe(diagnostic.params);
});

it.each(['required', 'dependencies'])(
  'projects %s only for the exact missing member',
  (keyword) => {
    const error = Object.freeze({
      ...diagnostic,
      keyword,
      instancePath: '/a.b',
      params: Object.freeze({ missingProperty: 'a/b~c', extra: 2 }),
    });
    expect(projectValidationError(error, '/a.b/a~1b~0c', 'container')).toEqual({
      ...error,
      instancePath: '',
      params: { missingProperty: '', extra: 2 },
    });
    expect(
      projectValidationError(error, '/a/b/a~1b~0c', 'container'),
    ).toBeUndefined();
    expect(projectValidationError(error, '/a.b', 'field')?.params).toBe(
      error.params,
    );
    expect(
      projectValidationError(
        { ...error, params: { missingProperty: 0 } },
        '/a.b/0',
        'field',
      ),
    ).toBeUndefined();
  },
);

it('keeps additional member placement explicit, including the empty property', () => {
  const error = {
    ...diagnostic,
    keyword: 'additionalProperties',
    instancePath: '',
    params: { additionalProperty: '' },
  };
  expect(projectValidationError(error, '/', 'container')).toBeUndefined();
  expect(projectValidationError(error, '/', 'field')).toEqual(error);
  const named = { ...error, params: { additionalProperty: 'a/b~c' } };
  expect(projectValidationError(named, '/a~1b~0c', 'field')).toEqual(error);
  expect(
    projectValidationError(named, '/a~1b~0c', 'container'),
  ).toBeUndefined();
});

test('selects summary diagnostics by pointer segment and preserves repeated report occurrences', () => {
  const first = {
    instancePath: '/rows/1',
    keyword: 'required',
    params: { missingProperty: 'name/a' },
  };
  const sibling = { ...first, instancePath: '/rows/10' };
  const direct = {
    instancePath: '/rows/1',
    keyword: 'maxProperties',
    params: {},
  };
  const scope = appendValidationPointer('', ['rows', '1']);
  expect(validationTargetPointer(first)).toBe('/rows/1/name~1a');
  expect(
    selectValidationSummary(
      [
        [first, sibling],
        [direct, first],
      ],
      [scope, scope],
      validationTargetPointer,
    ),
  ).toEqual([first, direct, first]);
  expect(
    selectValidationSummary([[first]], [], validationTargetPointer),
  ).toEqual([]);
  expect(
    selectValidationSummary([[first]], [''], validationTargetPointer),
  ).toEqual([first]);
});

test('keeps host diagnostics in every display mode and can retain container-owned names', () => {
  const error = {
    instancePath: '/data',
    keyword: 'propertyNames',
    params: { propertyName: 'bad~key' },
  };
  const extra = {
    ...error,
    keyword: 'additionalProperties',
    params: { additionalProperty: '' },
  };
  expect(validationTargetPointer(error)).toBe('/data/bad~0key');
  expect(validationTargetPointer(error, { propertyNames: 'container' })).toBe(
    '/data',
  );
  expect(validationTargetPointer(extra)).toBe('/data/');
  expect(
    validationTargetPointer(extra, { additionalProperties: 'container' }),
  ).toBe('/data');
  expect(
    displayableValidationErrors<typeof error | typeof extra>({
      errors: [error],
      additionalErrors: [extra],
    }),
  ).toEqual([[error], [extra]]);
  for (const validationMode of ['ValidateAndHide', 'NoValidation']) {
    expect(
      displayableValidationErrors<typeof error | typeof extra>({
        errors: [error],
        additionalErrors: [extra],
        validationMode,
      }),
    ).toEqual([undefined, [extra]]);
  }
});
