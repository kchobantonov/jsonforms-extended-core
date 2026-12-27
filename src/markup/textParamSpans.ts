/** Offsets refer to the resolved source text after any Markdown escaping. */
export interface TextParamSubstitution {
  name: string;
  start: number;
  end: number;
}

export function textParamSpansEnabled(
  options: Record<string, unknown> | undefined,
  config: unknown,
): boolean {
  const host = config as
    | { jsonformsExtended?: { markup?: { textParamSpans?: unknown } } }
    | undefined;
  const local = options?.textParamSpans;
  return typeof local === 'boolean'
    ? local
    : host?.jsonformsExtended?.markup?.textParamSpans === true;
}
