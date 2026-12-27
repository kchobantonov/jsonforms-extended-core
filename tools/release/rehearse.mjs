import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { releaseManifest } from './manifest.mjs';

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
const writeJson = (file, value) =>
  writeFileSync(file, JSON.stringify(value, null, 2) + '\n');

function planVersions(root, staging, run) {
  const planPath = path.join(staging, 'plan.json');
  const pending = readdirSync(path.join(root, '.changeset')).some(
    (file) => file.endsWith('.md') && file !== 'README.md',
  );
  run('pnpm', [
    'exec',
    'changeset',
    'status',
    ...(pending ? [] : ['--since=HEAD']),
    '--output',
    planPath,
  ]);
  return new Map(
    readJson(planPath).releases.map(({ name, newVersion }) => [
      name,
      newVersion,
    ]),
  );
}

function pack(run, destination, directory) {
  run(
    'pnpm',
    ['--config.ignore-scripts=true', 'pack', '--out', destination],
    directory,
  );
}

function prepareArtifact({
  packageRoot,
  staging,
  directory,
  original,
  run,
  output,
  versions,
  validatePackage,
}) {
  const unpack = path.join(staging, directory);
  mkdirSync(unpack);
  const raw = path.join(unpack, 'original.tgz');
  pack(run, raw, packageRoot);
  run('tar', ['-xzf', raw, '-C', unpack]);
  const packedRoot = path.join(unpack, 'package');
  const manifestPath = path.join(packedRoot, 'package.json');
  const manifest = releaseManifest(original, readJson(manifestPath), versions);
  writeJson(manifestPath, manifest);
  validatePackage({
    original,
    manifest,
    packedRoot,
    packageRoot,
    unpack,
    directory,
    run,
  });
  const tarball = path.join(output, `${directory}-${manifest.version}.tgz`);
  pack(run, tarball, packedRoot);
  rmSync(unpack, { recursive: true, force: true });
  return [manifest.name, `file:${tarball}`];
}

function packageEntry(root, directory) {
  const packageRoot = path.join(root, 'packages', directory);
  const original = readJson(path.join(packageRoot, 'package.json'));
  return { directory, packageRoot, original };
}

function publicPackages(root, selections) {
  const entries = readdirSync(path.join(root, 'packages'))
    .sort()
    .map((directory) => packageEntry(root, directory));
  const published = entries.filter(({ original }) => !original.private);
  if (!selections.size) return published;
  return published.filter(({ original }) => selections.has(original.name));
}

/** Rehearse pending package versions in isolated copies. The consumer owns its artifact checks. */
export function rehearseRelease({
  root,
  output,
  selected = [],
  validatePackage,
}) {
  const staging = mkdtempSync(path.join(tmpdir(), 'jsonforms-release-'));
  const selections = new Set(selected);
  const run = (command, args, cwd = root) =>
    execFileSync(command, args, { cwd, stdio: 'inherit' });
  try {
    mkdirSync(output, { recursive: true });
    const versions = planVersions(root, staging, run);
    const packages = publicPackages(root, selections);
    for (const name of selections) {
      if (!packages.some(({ original }) => original.name === name))
        throw new Error('Unknown public package: ' + name);
    }
    const overrides = Object.fromEntries(
      packages.map((entry) =>
        prepareArtifact({
          ...entry,
          staging,
          output,
          versions,
          run,
          validatePackage,
        }),
      ),
    );
    writeJson(path.join(output, 'overrides.json'), overrides);
    console.log(`Validated release tarballs and overrides: ${output}`);
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}
