/**
 * Which URLs a URL-bearing element may navigate to or load.
 *
 * Section 12 of the specification makes this a MUST for every URL-bearing
 * value - `Link.href`, `ImageView.src`, Markdown links and images - and fixes
 * the defaults below for when no configuration is supplied.
 */
export interface UrlPolicy {
  allowedSchemes: string[];
  allowRelative: boolean;
  allowImageDataUrls: boolean;
}

export const defaultUrlPolicy: UrlPolicy = {
  allowedSchemes: ['https', 'http', 'mailto'],
  allowRelative: true,
  allowImageDataUrls: false,
};

/** Reads `config.jsonformsExtended.security.urlPolicy`, filling in defaults. */
export const resolveUrlPolicy = (config: unknown): UrlPolicy => {
  const extended = (config as Record<string, unknown> | undefined)
    ?.jsonformsExtended as Record<string, unknown> | undefined;
  const security = extended?.security as Record<string, unknown> | undefined;
  const supplied = security?.urlPolicy as Partial<UrlPolicy> | undefined;
  if (!supplied) {
    return defaultUrlPolicy;
  }
  return {
    allowedSchemes: Array.isArray(supplied.allowedSchemes)
      ? supplied.allowedSchemes.map((scheme) => String(scheme).toLowerCase())
      : defaultUrlPolicy.allowedSchemes,
    allowRelative:
      supplied.allowRelative === undefined
        ? defaultUrlPolicy.allowRelative
        : supplied.allowRelative === true,
    allowImageDataUrls:
      supplied.allowImageDataUrls === undefined
        ? defaultUrlPolicy.allowImageDataUrls
        : supplied.allowImageDataUrls === true,
  };
};

/** `scheme:` at the start of a URL. Deliberately strict about what counts. */
const SCHEME = /^([a-zA-Z][a-zA-Z0-9+.-]*):/;

// Classify destinations with a conservative normalization. Renderers retain
// the original destination when their host approves it.
function normalizedUrl(url: string): string {
  // oxlint-disable-next-line no-control-regex
  return url.replace(/[\u0000- ]/g, '');
}

function schemeOf(url: string): string | undefined {
  return SCHEME.exec(url)?.[1]?.toLowerCase();
}

function isAllowedDestination(url: string, policy: UrlPolicy): boolean {
  // HTTP hosts treat reverse solidus as a slash at the authority boundary.
  if (/^[/\\]{2}/.test(url)) return false;
  if (!url) return true;
  const scheme = schemeOf(url);
  return scheme === undefined
    ? policy.allowRelative
    : policy.allowedSchemes.includes(scheme);
}

/** Check a Link destination or the normal destination of an ImageView. */
export function isAllowedUrl(
  url: unknown,
  policy: UrlPolicy = defaultUrlPolicy,
): boolean {
  return (
    typeof url === 'string' && isAllowedDestination(normalizedUrl(url), policy)
  );
}

/** `data:image/<subtype>;...` - an inline image, and nothing else. */
const IMAGE_DATA_URL = /^data:image\/[a-zA-Z0-9.+-]+[;,]/i;

/** Check an image source. Inline data requires an explicit opt-in and an image media type. */
export function isAllowedImageUrl(
  url: unknown,
  policy: UrlPolicy = defaultUrlPolicy,
): boolean {
  if (typeof url !== 'string') return false;
  const candidate = normalizedUrl(url);
  if (schemeOf(candidate) === 'data') {
    return policy.allowImageDataUrls && IMAGE_DATA_URL.test(candidate);
  }
  return isAllowedDestination(candidate, policy);
}
