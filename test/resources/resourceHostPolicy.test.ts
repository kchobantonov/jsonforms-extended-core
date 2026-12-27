import { expect, it } from 'vite-plus/test';
import {
  TRUST_DYNAMIC_FUNCTIONS,
  createArrayChoiceSchemaPolicy,
  dynamicUiOptions,
  mergeBranchErrors,
  resourcesEnabled,
} from '../../src/index.js';

it('requires explicit activation and the exact in-process capability for dynamic functions', () => {
  const external = { team: 'research' };
  const config = {
    jsonformsExtended: {
      dynamic: { enabled: true, trusted: TRUST_DYNAMIC_FUNCTIONS },
    },
  };
  expect(dynamicUiOptions(config, external)).toEqual({
    external,
    trustedFunctions: true,
  });
  expect(
    dynamicUiOptions({
      jsonformsExtended: {
        dynamic: { enabled: true, trusted: Symbol('TRUST_DYNAMIC_FUNCTIONS') },
      },
    }),
  ).toEqual({ external: undefined, trustedFunctions: false });
  expect(
    dynamicUiOptions(
      { jsonformsExtended: { dynamic: { enabled: 'true' } } },
      external,
    ),
  ).toBeUndefined();
  expect(resourcesEnabled(config)).toBe(false);
  expect(
    resourcesEnabled({ jsonformsExtended: { resources: { enabled: true } } }),
  ).toBe(false);
  expect(
    resourcesEnabled({
      jsonformsExtended: {
        ...config.jsonformsExtended,
        resources: { enabled: true },
      },
    }),
  ).toBe(true);
});

it('deduplicates equivalent branch feedback and preserves distinct limits and targets', () => {
  const error = {
    instancePath: '/item',
    keyword: 'minLength',
    params: { limit: 2 },
    message: 'Short',
    schemaPath: '#/properties/item/minLength',
  };
  const duplicate = { ...error, schemaPath: '#/minLength' };
  const otherLimit = { ...error, params: { limit: 3 } };
  const otherTarget = { ...error, instancePath: '/other' };
  expect(
    mergeBranchErrors([error], [duplicate, otherLimit, otherTarget]),
  ).toEqual([error, otherLimit, otherTarget]);
});

it('selects typed array variants with or without host tester context', () => {
  const policy = createArrayChoiceSchemaPolicy((schema) => schema);
  const schema = {
    type: 'array',
    uniqueItems: true,
    items: { type: 'string', enum: ['a', 'b'] },
  };
  const tester = policy.arrayChoiceTester('multi-select');
  const control = {
    type: 'Control',
    scope: '#',
    options: { variant: 'multi-select' },
  };
  expect(tester(control, schema)).toBe(true);
  expect(tester(control, schema, { rootSchema: schema })).toBe(true);
  expect(tester(control, { ...schema, uniqueItems: false })).toBe(false);
});
