import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Both builds expose the same factory-based API. Give NodeNext consumers
// declaration files matching the module kind of their chosen entry point.
for (const file of readdirSync('dist', { recursive: true })) {
  if (typeof file !== 'string' || !file.endsWith('.d.ts')) continue;
  const source = join('dist', file);
  const declaration = readFileSync(source, 'utf8').replace(
    /(from ['"]\.\.?\/[^'"]+)\.js(['"])/g,
    '$1.cjs$2',
  );
  writeFileSync(source.replace(/\.d\.ts$/, '.d.cts'), declaration);
}
