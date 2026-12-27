import { collectFonts } from './fontStylesheets.js';

type FontStyle = {
  element: HTMLStyleElement;
  owners: Map<symbol, string[]>;
};

// Share registrations between standalone bundles loaded into the same document.
const registryKey = Symbol.for('jsonforms:document-font-styles');
const bundledKey = Symbol.for('jsonforms:bundled-font-styles');
type FontDocument = Document & {
  [registryKey]?: Map<string, FontStyle>;
  [bundledKey]?: Set<string>;
};

export function setFontRules(
  document: FontDocument,
  id: string,
  owner: symbol,
  rules: string[],
  beforeId?: string,
) {
  const registry = (document[registryKey] ??= new Map());
  let entry = registry.get(id);
  if (!entry) {
    if (!rules.length) return;
    const element = document.createElement('style');
    element.id = id;
    entry = { element, owners: new Map() };
    registry.set(id, entry);
  }

  const { element, owners } = entry;
  if (rules.length) owners.set(owner, rules);
  else owners.delete(owner);
  if (!owners.size) {
    element.remove();
    registry.delete(id);
    return;
  }

  // Keep the last occurrence of duplicate rules to preserve cascade order.
  const css = [...new Set([...owners.values()].flat().reverse())]
    .reverse()
    .join('\n');
  if (element.textContent !== css) element.textContent = css;
  if (element.parentNode !== document.head) {
    const before = beforeId ? registry.get(beforeId)?.element : undefined;
    document.head.insertBefore(
      element,
      before?.parentNode === document.head ? before : null,
    );
  }
}

export function registerBundledFonts(
  document: FontDocument,
  id: string,
  customId: string,
  css: string,
) {
  if (!css) return;
  const bundled = (document[bundledKey] ??= new Set());
  if (bundled.has(id)) return;
  bundled.add(id);
  const owner = Symbol(id);
  const { direct, imports } = collectFonts(document, css);
  setFontRules(document, id, owner, direct, customId);
  if (imports.length) {
    void Promise.all(imports).then((rules) =>
      setFontRules(document, id, owner, [...rules.flat(), ...direct], customId),
    );
  }
}
