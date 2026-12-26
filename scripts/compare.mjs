// Optional local source comparison. Only run with trusted renderer checkouts.
import assert from 'node:assert/strict';
import {
  mkdtempSync,
  rmSync,
  writeFileSync,
  readFileSync,
  existsSync,
  symlinkSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { createRequire } from 'node:module';
import ts from 'typescript';
import * as shared from '../dist/layout/index.js';

const root = resolve(process.argv[2] ?? '..');
const require = createRequire(import.meta.url);
for (const path of [
  'jsonforms-react-renderers/packages/jsonforms-react-renderer-common/src/layout',
  'jsonforms-svelte/packages/jsonforms-svelte-renderer-common/src/lib/layout',
]) {
  const dir = mkdtempSync(join(tmpdir(), 'layout-'));
  try {
    writeFileSync(join(dir, 'package.json'), '{"type":"commonjs"}');
    let packageDirectory = resolve(root, path);
    while (!existsSync(join(packageDirectory, 'package.json'))) {
      const parent = dirname(packageDirectory);
      if (parent === packageDirectory)
        throw Error('Adapter package not found: ' + path);
      packageDirectory = parent;
    }
    symlinkSync(
      join(packageDirectory, 'node_modules'),
      join(dir, 'node_modules'),
      'dir',
    );
    for (const name of ['layoutIdentity', 'layoutSizing', 'groupRegions']) {
      const source = readFileSync(join(root, path, name + '.ts'), 'utf8');
      writeFileSync(
        join(dir, name + '.js'),
        ts.transpileModule(source, {
          compilerOptions: {
            module: ts.ModuleKind.CommonJS,
            target: ts.ScriptTarget.ES2022,
          },
        }).outputText,
      );
    }
    const sizing = require(join(dir, 'layoutSizing.js'));
    const group = {
      ...require(join(dir, 'layoutIdentity.js')),
      ...require(join(dir, 'groupRegions.js')),
    };
    const context = shared.createLayoutContext();
    const child = Object.freeze({ type: 'Label', slot: 'header' });
    const original = Object.freeze({
      type: 'Group',
      elements: Object.freeze([child, child, { type: 'Label' }]),
    });
    function snapshot(api) {
      const elements = api.retainLayoutPositions(
        original.elements,
        original.elements.slice(1),
        [1, 2],
      );
      const filtered = api.retainLayoutAuthor(original, {
        ...original,
        elements,
      });
      const view = api.groupRegions(filtered);
      return [
        api.groupRegions(original),
        view,
        api.layoutChildKey(view.body, 0),
      ];
    }
    assert.deepEqual(snapshot(group), snapshot(context));
    const config = {
      jsonformsExtended: {
        layoutDefaults: { gridColumns: 12, gap: 8, wrap: true },
      },
    };
    for (const options of [{}, { gap: 0, gridColumns: 6, wrap: false }]) {
      for (const key of ['resolveGridColumns', 'resolveWrap', 'resolveGap'])
        assert.equal(
          shared[key](options, config, 'row'),
          sizing[key](options, config, 'row'),
        );
      for (const layout of [
        {},
        { width: 20 },
        { span: 2 },
        { weight: 3 },
        { span: 18, minWidth: 0 },
      ]) {
        const args = [
          { type: 'Label', options: { layout } },
          'row',
          shared.resolveGridColumns(options, config),
          shared.resolveGap(options, config, 'row'),
        ];
        assert.deepEqual(
          shared.itemSizing(...args).style,
          sizing.itemSizing(...args).style,
        );
      }
    }
    console.log(
      path,
      'matched Group and row fixtures. Default Spacer flex:',
      sizing.itemSizing({ type: 'Spacer' }, 'row', 16, 16).style.flex,
      'shared:',
      shared.itemSizing({ type: 'Spacer' }, 'row', 16, 16).style.flex,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
