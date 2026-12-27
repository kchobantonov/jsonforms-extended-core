import {
  collectNestedResources,
  rebaseLocalReferences,
  resolvedUri,
  schemaLocation,
} from './editorSchemaReferences.js';

interface MonacoSchemaEntry {
  readonly uri: string;
  readonly fileMatch?: string[];
  readonly schema?: unknown;
}

interface MonacoSchemaOptions {
  readonly schemas?: MonacoSchemaEntry[];
}

/** The subset of Monaco JSON defaults needed for form-owned registrations. */
export interface MonacoSchemaDefaults {
  readonly diagnosticsOptions: MonacoSchemaOptions;
  setDiagnosticsOptions(options: MonacoSchemaOptions): void;
}

/** Own only these two registrations; never replace another editor's schemas or host policy. */
export function createMonacoSchemaRegistration(
  defaults: MonacoSchemaDefaults,
  modelUri: string,
) {
  const rootUri = `${modelUri}.jsonforms-root-schema.json`;
  const sectionUri = `${modelUri}.jsonforms-section-schema.json`;
  const owned = (entry: MonacoSchemaEntry) =>
    entry.uri === rootUri || entry.uri === sectionUri;
  let registered = false;
  return {
    update(schema: object | boolean, rootSchema: object, embedded = false) {
      const location =
        embedded && typeof schema === 'object'
          ? schemaLocation(rootSchema, schema)
          : undefined;
      // Take plain snapshots before passing authored schemas to Monaco’s worker.
      const plainSchema = JSON.parse(JSON.stringify(schema)) as
        | object
        | boolean;
      const plainRoot = JSON.parse(JSON.stringify(rootSchema)) as object;
      const rootBase =
        '$id' in plainRoot && typeof plainRoot.$id === 'string'
          ? (resolvedUri(plainRoot.$id, rootUri) ?? rootUri)
          : rootUri;
      const rootResources = new Map<string, string>([[rootBase, rootUri]]);
      const rootAnchors = new Map<string, string>();
      collectNestedResources(
        plainRoot,
        rootUri,
        rootBase,
        rootResources,
        rootAnchors,
      );
      const sectionResources = new Map(rootResources);
      const sectionAnchors = new Map(rootAnchors);
      collectNestedResources(
        plainSchema,
        sectionUri,
        rootBase,
        sectionResources,
        sectionAnchors,
      );
      const section = (
        location !== undefined
          ? { $ref: `${rootUri}#${location}` }
          : rebaseLocalReferences(
              plainSchema,
              sectionUri,
              rootUri,
              sectionResources,
              sectionAnchors,
              rootBase,
            )
      ) as object | boolean;
      const root = rebaseLocalReferences(
        plainRoot,
        rootUri,
        rootUri,
        rootResources,
        rootAnchors,
        rootBase,
      ) as object;
      defaults.setDiagnosticsOptions({
        ...defaults.diagnosticsOptions,
        schemas: [
          ...(defaults.diagnosticsOptions.schemas ?? []).filter(
            (entry) => !owned(entry),
          ),
          { uri: rootUri, schema: { ...root, $id: rootUri } },
          { uri: sectionUri, fileMatch: [modelUri], schema: section },
        ],
      });
      registered = true;
    },
    clear() {
      if (!registered) return;
      registered = false;
      defaults.setDiagnosticsOptions({
        ...defaults.diagnosticsOptions,
        schemas: (defaults.diagnosticsOptions.schemas ?? []).filter(
          (entry) => !owned(entry),
        ),
      });
    },
  };
}
