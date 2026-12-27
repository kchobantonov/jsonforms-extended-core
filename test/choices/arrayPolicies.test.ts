import { expect, it } from 'vite-plus/test';
import {
  addChoice,
  arrayChoiceItemErrors,
  createArrayChoiceErrorProjector,
  arrayChoicesOf,
  asArrayValue,
  canAddChoice,
  canRemoveChoice,
  createArrayChoiceSchemaPolicy,
  hasStringItems,
  isSelected,
  removeChoiceAt,
  selectArrayChoices,
} from '../../src/choices/index.js';

it('recognizes only string choices and retains authored titles and identity', () => {
  expect(
    arrayChoicesOf({
      oneOf: [{ const: 'alpha', title: 'Alpha' }, { const: 'beta' }],
    }),
  ).toEqual([
    { value: 'alpha', label: 'Alpha' },
    { value: 'beta', label: 'beta' },
  ]);
  expect(arrayChoicesOf({ enum: ['alpha', 1] })).toBeUndefined();
  expect(arrayChoicesOf({ oneOf: [false, { const: 'x' }] })).toBeUndefined();
  expect(arrayChoicesOf({ enum: ['alpha'] })).toEqual([
    { value: 'alpha', label: 'alpha' },
  ]);
  expect(hasStringItems({ type: ['string'] })).toBe(true);
  expect(hasStringItems({ type: ['string', 'null'] })).toBe(false);
});

it('uses the scoped item schema and selects only supported array controls', () => {
  const schema = {
    type: 'array',
    uniqueItems: true,
    items: { $ref: '#/items' },
  };
  const policy = createArrayChoiceSchemaPolicy((candidate, scope) => {
    if (scope === '#/items') return { type: 'string', enum: ['a'] };
    if (scope === '#/other') throw Error('Unknown scope');
    return candidate;
  });
  const ui = {
    type: 'Control',
    scope: '#/properties/choices',
    options: { variant: 'multi-select' },
  };
  expect(policy.supportsArrayChoice(ui, schema, schema, 'multi-select')).toBe(
    true,
  );
  expect(
    policy.supportsArrayChoice(
      { ...ui, type: 'Group' },
      schema,
      schema,
      'multi-select',
    ),
  ).toBe(false);
  expect(
    policy.supportsArrayChoice(
      { ...ui, scope: '#/other' },
      schema,
      schema,
      'multi-select',
    ),
  ).toBe(false);
  expect(
    policy.supportsArrayChoice(
      ui,
      { ...schema, uniqueItems: false },
      schema,
      'multi-select',
    ),
  ).toBe(false);
  const chips = { ...ui, options: { variant: 'chips' } };
  expect(
    policy.supportsArrayChoice(
      chips,
      { type: 'array', items: { type: 'string' } },
      schema,
      'chips',
    ),
  ).toBe(true);
  expect(
    policy.supportsArrayChoice(
      chips,
      { type: 'array', items: [{ type: 'string' }] },
      schema,
      'chips',
    ),
  ).toBe(false);
  expect(
    policy.resolveItemSchema({ type: 'array', items: true }, schema),
  ).toBeUndefined();
});

it('restricts atomic selection without dropping unrecognized values', () => {
  const values = ['a', 'unknown'];
  const choices = [
    { id: 'a', value: 'a', label: 'A' },
    { id: 'b', value: 'b', label: 'B' },
  ];
  const limits = { restrict: true, minItems: 2, maxItems: 2 };
  expect(selectArrayChoices(values, choices, ['a'], ['b'], limits)).toEqual([
    'unknown',
    'b',
  ]);
  expect(selectArrayChoices(values, choices, ['a'], ['a', 'b'], limits)).toBe(
    values,
  );
  expect(selectArrayChoices(values, choices, ['a'], ['missing'], limits)).toBe(
    values,
  );
  expect(selectArrayChoices(values, choices, ['a'], [], limits)).toBe(values);
  expect(canAddChoice(values, limits)).toBe(false);
  expect(canRemoveChoice(values, limits)).toBe(false);
  expect(asArrayValue('raw')).toEqual([]);
  expect(isSelected([false, 1], '1')).toBe(false);
  expect(addChoice(values, 'a', true)).toBe(values);
  expect(removeChoiceAt(values, 0.5)).toBe(values);
  expect(removeChoiceAt(values, 1)).toEqual(['a']);
});

it('routes direct errors by literal owner path and exact source position', () => {
  const owner = ['account.list', 'labels'];
  const direct = { path: [...owner, '1'] };
  const errors = [
    direct,
    { path: [...owner] },
    { path: [...owner, '01'] },
    { path: [...owner, '0', 'unrelated'] },
    { path: ['account', 'list', 'labels', '0'] },
    { path: [...owner, '7'] },
  ];
  expect(arrayChoiceItemErrors(errors, owner, 2, ({ path }) => path)).toEqual([
    [],
    [direct],
  ]);
});

it('projects item diagnostics with the renderer path representation', () => {
  const error = { path: ['team.names', '1'] };
  const project = createArrayChoiceErrorProjector(
    (owner: string) => [owner],
    (input: typeof error) => input.path,
  );
  expect(project([error], 'team.names', 2)).toEqual([[], [error]]);
});
