import { describe, expect, it } from 'vite-plus/test';
import { resolveSchemaDialect } from '../../src/index.js';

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
    ).toBe('draft-07');
    expect(resolveSchemaDialect({ $id: draft2020 }, undefined)).toBe(
      'draft-07',
    );
  });
});
