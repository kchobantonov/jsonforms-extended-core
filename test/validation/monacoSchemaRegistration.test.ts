import { expect, it, vi } from 'vite-plus/test';
import {
  createMonacoSchemaRegistration,
  type MonacoSchemaDefaults,
} from '../../src/index.js';

type DiagnosticsOptions = MonacoSchemaDefaults['diagnosticsOptions'];

function editorDefaults(
  initial: DiagnosticsOptions & { validate?: boolean } = {},
) {
  const defaults = {
    diagnosticsOptions: initial,
    setDiagnosticsOptions: vi.fn((options: DiagnosticsOptions) => {
      defaults.diagnosticsOptions = options;
    }),
  };
  return defaults;
}

it('preserves host and sibling editor entries when an owned schema changes or is cleared', () => {
  const host = { uri: 'https://host.example/schema', fileMatch: ['host.json'] };
  const defaults = editorDefaults({ validate: false, schemas: [host] });
  const model = 'inmemory://first.json';
  const first = createMonacoSchemaRegistration(defaults, model);
  const second = createMonacoSchemaRegistration(
    defaults,
    'inmemory://second.json',
  );

  first.clear();
  expect(defaults.setDiagnosticsOptions).not.toHaveBeenCalled();
  first.update(false, {});
  second.update({ type: 'number' }, {});
  expect(
    defaults.diagnosticsOptions.schemas?.find((entry) =>
      entry.fileMatch?.includes(model),
    ),
  ).toMatchObject({ schema: false });
  first.update({ type: 'string' }, {});
  expect(defaults.diagnosticsOptions.schemas).toHaveLength(5);
  first.clear();
  expect(defaults.diagnosticsOptions.schemas).toHaveLength(3);
  second.clear();
  expect(defaults.diagnosticsOptions).toEqual({
    validate: false,
    schemas: [host],
  });
  expect(defaults.diagnosticsOptions.schemas?.[0]).toBe(host);
});

it('keeps embedded content under its original resource and rebases schema references without rewriting data', () => {
  const defaults = editorDefaults();
  const model = 'inmemory://embedded.json';
  const registration = createMonacoSchemaRegistration(defaults, model);
  const rootUri = model + '.jsonforms-root-schema.json';
  const nestedUri =
    rootUri + '#/properties/child/oneOf/1/contentSchema/properties/leaf~1x~0';
  const literal = { $ref: '#/properties/raw' };
  const content = {
    $id: 'nested.json',
    $anchor: 'mini',
    properties: {
      value: { $ref: '#/properties/name' },
      name: { type: 'string' },
    },
    const: literal,
  };
  const root = {
    $id: 'https://example.invalid/root.json',
    $anchor: 'root',
    properties: {
      other: false,
      child: {
        oneOf: [
          false,
          { contentSchema: { properties: { 'leaf/x~': content } } },
        ],
      },
    },
    $defs: {
      root: { $ref: '#root' },
      child: { $ref: 'nested.json' },
      anchor: { $ref: 'nested.json#mini' },
      raw: { $ref: '#/properties/other' },
      relative: { $ref: 'other.json' },
      remote: { $ref: 'https://schemas.invalid/other' },
      unknown: { $ref: '#unknown' },
    },
    examples: [literal],
    default: literal,
  };
  const original = structuredClone(root);
  registration.update(content, root, true);
  const [top, section] = defaults.diagnosticsOptions.schemas!;
  expect(top.schema).toMatchObject({
    $defs: {
      root: { $ref: rootUri },
      child: { $ref: nestedUri },
      anchor: { $ref: nestedUri },
      raw: { $ref: rootUri + '#/properties/other' },
      relative: { $ref: 'https://example.invalid/other.json' },
      remote: root.$defs.remote,
      unknown: { $ref: rootUri + '#unknown' },
    },
    properties: {
      child: {
        oneOf: [
          false,
          {
            contentSchema: {
              properties: {
                'leaf/x~': {
                  properties: {
                    value: { $ref: nestedUri + '/properties/name' },
                  },
                  const: literal,
                },
              },
            },
          },
        ],
      },
    },
    examples: [literal],
    default: literal,
  });
  expect(section.fileMatch).toEqual([model]);
  expect(section.schema).toEqual({ $ref: nestedUri });
  expect(root).toEqual(original);

  registration.update({ $ref: 'nested.json#/properties/name' }, root);
  expect(defaults.diagnosticsOptions.schemas?.[1].schema).toEqual({
    $ref: nestedUri + '/properties/name',
  });
  registration.update({ type: 'string' }, root, true);
  expect(defaults.diagnosticsOptions.schemas?.[1].schema).toEqual({
    type: 'string',
  });
});

it('accepts untitled model URIs and leaves unrelated invalid resource IDs alone', () => {
  const defaults = editorDefaults();
  const registration = createMonacoSchemaRegistration(
    defaults,
    'untitled:document',
  );
  registration.update(
    { $ref: '#/definitions/x' },
    {
      $id: 'http://[',
      definitions: { x: { $id: 'http://[', type: 'number' } },
    },
  );
  expect(defaults.diagnosticsOptions.schemas?.[1].schema).toMatchObject({
    $ref: expect.stringContaining('#/definitions/x'),
  });
});
