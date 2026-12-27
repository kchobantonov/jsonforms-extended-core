const dependencyFields = [
  'dependencies',
  'devDependencies',
  'optionalDependencies',
  'peerDependencies',
];

function workspacePrefix(name, range) {
  const prefix = range.slice('workspace:'.length);
  if (!['*', '^', '~'].includes(prefix)) {
    throw new Error(`${name}: unsupported workspace range ${range}`);
  }
  return prefix === '*' ? '' : prefix;
}

const dependencyEntries = (dependencies) => Object.entries(dependencies ?? {});

function updateDependencyField(manifest, dependencies, field, versions) {
  for (const [name, range] of dependencyEntries(dependencies)) {
    if (!range.startsWith('workspace:') || !versions.has(name)) continue;
    manifest[field] = {
      ...manifest[field],
      [name]: workspacePrefix(manifest.name, range) + versions.get(name),
    };
  }
}

export function releaseManifest(original, packed, versions) {
  const manifest = structuredClone(packed);
  manifest.version = versions.get(original.name) ?? original.version;
  for (const field of dependencyFields) {
    updateDependencyField(manifest, original[field], field, versions);
  }
  assertPublishableManifest(manifest);
  return manifest;
}

function assertResolvedDependencies(manifest, field) {
  for (const [name, range] of dependencyEntries(manifest[field])) {
    if (/^(workspace|catalog|link|file):/.test(range)) {
      throw new Error(
        `${manifest.name}: unresolved local dependency ${field}.${name}: ${range}`,
      );
    }
  }
}

export function assertPublishableManifest(manifest) {
  if (manifest.private) throw new Error(`${manifest.name}: private package`);
  for (const field of dependencyFields)
    assertResolvedDependencies(manifest, field);
}
