type Presentation =
  | 'automatic'
  | 'table'
  | 'expandable'
  | 'composed'
  | 'ag-grid'
  | 'list-with-detail';

type Declaration = {
  readonly remoteCollectionPresentations: readonly Presentation[];
};

/** Declare which projected collection presentations a registry entry supports. */
export function remoteCollectionPresentation(
  ...presentations: readonly Presentation[]
): Declaration {
  return { remoteCollectionPresentations: presentations };
}

/** Check the actual dispatch winner before allowing a provider to read. */
export function supportsRemoteCollectionPresentation<Entry extends object>(
  entries: readonly Entry[],
  rank: (entry: Entry) => number,
  control: { type: string; options?: Readonly<Record<string, unknown>> },
): boolean {
  const requested =
    control.type === 'ListWithDetail'
      ? 'list-with-detail'
      : (control.options?.variant ?? 'automatic');
  let bestRank = -1;
  let best: (Entry & Partial<Declaration>) | undefined;
  for (const entry of entries) {
    const candidate = rank(entry);
    if (candidate > bestRank) {
      bestRank = candidate;
      best = entry;
    }
  }
  return (
    best?.remoteCollectionPresentations?.some(
      (presentation) => presentation === requested,
    ) ?? false
  );
}
