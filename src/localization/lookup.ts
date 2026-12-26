/** RFC 4647 lookup candidates, preserving the requested formatting locale separately. */
export function localeCandidates(
  requested?: string,
  fallback = 'en',
): string[] {
  const candidates = new Set<string>();
  for (const locale of [requested, fallback]) {
    const parts =
      locale?.trim().replaceAll('_', '-').toLowerCase().split('-') ?? [];
    if (parts.some((part) => !part)) continue;
    while (parts.length) {
      candidates.add(parts.join('-'));
      parts.pop();
      // A trailing extension singleton cannot be looked up by itself.
      if (parts.at(-1)?.length === 1) parts.pop();
    }
  }
  return [...candidates];
}

export type MessageCatalogs = Readonly<Record<string, unknown>>;

function localeCatalog(
  catalogs: MessageCatalogs | undefined,
  locale: string,
): unknown {
  if (!catalogs) return undefined;
  if (Object.hasOwn(catalogs, locale)) return catalogs[locale];
  const key = Object.keys(catalogs).find(
    (candidate) => candidate.replaceAll('_', '-').toLowerCase() === locale,
  );
  return key === undefined ? undefined : catalogs[key];
}

/** Exact flat keys take precedence over nested keys; inherited fields are inaccessible. */
export function lookupMessage(
  catalog: unknown,
  key: string,
): string | undefined {
  if (!catalog || typeof catalog !== 'object') return undefined;
  if (Object.hasOwn(catalog, key)) {
    const value = (catalog as Record<string, unknown>)[key];
    return typeof value === 'string' ? value : undefined;
  }
  let value: unknown = catalog;
  for (const segment of key.split('.')) {
    if (!value || typeof value !== 'object' || !Object.hasOwn(value, segment))
      return undefined;
    value = (value as Record<string, unknown>)[segment];
  }
  return typeof value === 'string' ? value : undefined;
}

export interface LocalizedMessage {
  text: string;
  locale: string;
  /** Index into the supplied source list. Earlier sources win within a locale. */
  source: number;
}

export function lookupLocalizedMessage(
  key: string,
  requested: string | undefined,
  sources: readonly (MessageCatalogs | undefined)[],
  fallback = 'en',
): LocalizedMessage | undefined {
  for (const locale of localeCandidates(requested, fallback)) {
    for (const [source, catalogs] of sources.entries()) {
      const text = lookupMessage(localeCatalog(catalogs, locale), key);
      if (text !== undefined) return { text, locale, source };
    }
  }
  return undefined;
}
