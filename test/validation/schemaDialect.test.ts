import { describe, expect, it } from 'vite-plus/test';
import {
  resolveDataSchemaForValidation,
  resolveSchemaDialect,
  unsupportedDataSchemaDialect,
} from '../../src/index.js';

const draft07 = 'http://json-schema.org/draft-07/schema#';
const draft2020 = 'https://json-schema.org/draft/2020-12/schema';
const config = (defaultSchemaDialect: unknown) => ({
  jsonformsExtended: { defaultSchemaDialect },
});

describe('default schema dialect', () => {
  it('defaults to Draft-07 and honors a supported config URI', () => {
    expect(resolveSchemaDialect({}, undefined)).toBe('draft-07');
    expect(resolveSchemaDialect(true, config(draft2020))).toBe('draft-2020-12');
    expect(resolveSchemaDialect({}, config(draft2020 + '#'))).toBe(
      'draft-2020-12',
    );
    expect(resolveSchemaDialect({}, config(draft07))).toBe('draft-07');
    expect(resolveSchemaDialect({}, config(true))).toBe('draft-07');
  });

  it('prioritizes the root declaration and ignores the schema resource ID', () => {
    expect(resolveSchemaDialect({ $schema: draft07 }, config(draft2020))).toBe(
      'draft-07',
    );
    expect(resolveSchemaDialect({ $schema: draft2020 }, config(draft07))).toBe(
      'draft-2020-12',
    );
    expect(
      resolveSchemaDialect({ $schema: 'urn:custom' }, config(draft2020)),
    ).toBe('draft-2020-12');
    expect(resolveSchemaDialect({ $id: draft2020 }, undefined)).toBe(
      'draft-07',
    );
  });
});

it('requires an explicit root dialect to be supported by the selected validator', () => {
  const supported = (uri: string) =>
    uri === draft07 || uri === 'urn:host-meta-schema';
  expect(unsupportedDataSchemaDialect({}, supported)).toBeUndefined();
  expect(
    unsupportedDataSchemaDialect({ $schema: draft07 }, supported),
  ).toBeUndefined();
  expect(
    unsupportedDataSchemaDialect(
      { $schema: 'urn:host-meta-schema' },
      supported,
    ),
  ).toBeUndefined();
  expect(
    unsupportedDataSchemaDialect({ $schema: 'urn:malformed' }, () => {
      throw new TypeError('Invalid URI');
    })?.code,
  ).toBe('dialect.unsupported');
  for (const dialect of ['', 42, draft2020]) {
    expect(
      unsupportedDataSchemaDialect({ $schema: dialect }, supported),
    ).toMatchObject({
      code: 'dialect.unsupported',
      details: { dialect },
    });
  }
});

it('projects the latest supported dialect without changing the authored schema', () => {
  const schema = { $schema: 'urn:unknown', type: 'string', minLength: 2 };
  for (const dialect of [draft2020, draft07]) {
    const result = resolveDataSchemaForValidation(
      schema,
      (uri) => uri === dialect,
    );
    expect(result.schema).toEqual({ ...schema, $schema: dialect });
    expect(result.diagnostic).toMatchObject({
      code: 'dialect.unsupported',
      details: { dialect: 'urn:unknown', effectiveDialect: dialect },
    });
  }
  expect(schema.$schema).toBe('urn:unknown');
});
