import { createAjv, Resolve, type JsonSchema } from '@jsonforms/core';
import { expect, it, vi } from 'vite-plus/test';
import {
  conditionalFieldsEnabled,
  createConditionalSchemaPolicy,
} from '../../src/conditional/schemaProjection.js';

const validator = createAjv();
const evaluate = vi.fn(
  (
    ajv: typeof validator,
    condition: JsonSchema,
    _root: JsonSchema,
    data: unknown,
  ) => Boolean(ajv.compile(condition)(data)),
);
const policy = createConditionalSchemaPolicy<JsonSchema, typeof validator>({
  resolveReference: (root, reference) => Resolve.schema(root, reference, root),
  evaluate,
});

it('checks a boolean locally before consulting the configured projection default', () => {
  const config = { jsonformsExtended: { conditionalFields: true } };
  expect(conditionalFieldsEnabled({}, config)).toBe(true);
  expect(
    conditionalFieldsEnabled({ options: { conditionalFields: false } }, config),
  ).toBe(false);
  expect(
    conditionalFieldsEnabled(
      { options: { conditionalFields: 'false' } },
      config,
    ),
  ).toBe(true);
  expect(conditionalFieldsEnabled({}, {})).toBe(false);
});

it('keeps the original validation schema and projects only active dependencies', () => {
  const schema = {
    type: 'object',
    properties: { trigger: {}, name: { type: 'string' } },
    required: ['name'],
    dependencies: {
      trigger: {
        properties: { name: { minLength: 2 }, detail: { type: 'string' } },
      },
      detail: ['name'],
    },
    allOf: [{ properties: { extra: { type: 'string' } } }],
    if: { properties: { name: { const: 'Ada' } }, required: ['name'] },
    then: { properties: { answer: { type: 'number' } }, required: ['answer'] },
    else: { properties: { alternative: { type: 'number' } } },
  } as JsonSchema;
  expect(policy.hasConditionalFields(schema)).toBe(true);
  const project = policy.createConditionalProjector({ immutableData: true });
  const data = { name: 'Ada', trigger: false, detail: '' };
  const first = project(schema, schema, data, validator);
  expect(first.schema).toMatchObject({
    properties: {
      name: { allOf: [{ type: 'string' }, { minLength: 2 }] },
      detail: {},
      answer: {},
      extra: {},
    },
    required: ['name', 'answer'],
  });
  expect(first.known).toContain('alternative');
  expect(first.schema.dependencies).toBeUndefined();
  expect(policy.authoredConditionalSchema(first.schema)).toBe(schema);
  evaluate.mockClear();
  expect(project(schema, schema, data, validator)).toBe(first);
  expect(evaluate).not.toHaveBeenCalled();
  expect(project(schema, schema, { ...data }, validator)).toBe(first);
  expect(
    project(schema, schema, { name: 'Other' }, validator).schema.properties,
  ).not.toHaveProperty('detail');
  expect(schema.dependencies).toBeDefined();
});

it('keeps references in their root context and reports each failed operation once', () => {
  const schema = {
    allOf: [{ $ref: '#/definitions/nope' }, { $ref: '#/definitions/missing' }],
    if: { type: 'string' },
    then: { properties: { active: {} } },
  } as JsonSchema;
  const failing = createConditionalSchemaPolicy<JsonSchema, object>({
    resolveReference: () => undefined,
    evaluate: () => {
      throw Error('invalid condition');
    },
    describe: (code) => code + ' author diagnostic',
  });
  expect(failing.hasConditionalFields(schema, new Set())).toBe(true);
  const actual = failing.projectConditionalFields(
    schema,
    schema,
    undefined,
    {},
  );
  expect(actual.diagnostics).toEqual([
    'conditional.referenceFailed author diagnostic',
    'conditional.evaluationFailed author diagnostic',
  ]);
  expect(actual.known).toContain('active');
  expect(actual.schema.properties).not.toHaveProperty('active');
});

it('detects contextual allOf, ignores child boundaries and terminates cyclic authoring', () => {
  const own = {
    properties: { child: { if: false, then: { properties: { nested: {} } } } },
  } as JsonSchema;
  expect(policy.hasConditionalFields(own)).toBe(false);
  const allOf = { allOf: [{ required: ['name'] }] } as JsonSchema;
  expect(policy.hasConditionalFields(allOf)).toBe(true);
  const root = {
    definitions: { detail: allOf },
    $ref: '#/definitions/detail',
  } as JsonSchema;
  expect(policy.hasConditionalFields(root)).toBe(true);
  expect(
    policy.projectConditionalFields(root, root, {}, validator).schema.required,
  ).toEqual(['name']);
  const cycle = { allOf: [] as unknown[] };
  cycle.allOf.push(cycle);
  expect(policy.hasConditionalFields(cycle)).toBe(false);
  expect(
    policy.projectConditionalFields(
      cycle as JsonSchema,
      cycle as JsonSchema,
      {},
      validator,
    ).known.size,
  ).toBe(0);
});
