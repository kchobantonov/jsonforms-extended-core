export type InputAdornment =
  | { kind: 'text'; text: string; i18n?: string; tooltip?: string }
  | {
      kind: 'icon';
      icon: string;
      label: string;
      i18n?: string;
      tooltip?: string;
      decorative?: false;
    }
  | { kind: 'icon'; icon: string; decorative: true };

export function normalizeInputAdornments(value: unknown): InputAdornment[] {
  const values = Array.isArray(value) ? value : [value];
  return values.flatMap((item) => {
    if (typeof item === 'string')
      return item && !Array.isArray(value)
        ? [{ kind: 'text' as const, text: item }]
        : [];
    if (!item || typeof item !== 'object') return [];
    const entry = item as Record<string, unknown>;
    if (entry.kind === 'text' && typeof entry.text === 'string' && entry.text)
      return [entry as InputAdornment];
    if (
      entry.kind === 'icon' &&
      typeof entry.icon === 'string' &&
      entry.icon &&
      (entry.decorative === true ||
        (typeof entry.label === 'string' && entry.label))
    )
      return [entry as InputAdornment];
    return [];
  });
}

export function supportsInputAdornments(
  schema:
    | {
        type?: unknown;
        enum?: unknown;
        format?: unknown;
        contentEncoding?: unknown;
      }
    | undefined,
  options: Record<string, unknown>,
): boolean {
  const type = schema?.type;
  if (type !== 'string' && type !== 'number' && type !== 'integer')
    return false;
  if (
    schema?.format === 'binary' ||
    schema?.format === 'byte' ||
    schema?.contentEncoding === 'base64'
  )
    return false;
  if (
    options.slider === true ||
    options.variant === 'otp' ||
    options.format === 'code' ||
    options.format === 'file' ||
    options.format === 'radio' ||
    options.showRadio === true
  )
    return false;
  return true;
}

const adornmentGlyphs = new Map([
  ['information', 'ⓘ'],
  ['account', '◉'],
  ['schedule', '◷'],
  ['lock', '🔒'],
]);

/** Resolve accessible label, tooltip and optional glyph with the form's translator. */
export function resolveAdornmentContent(
  adornment: InputAdornment,
  translate?: (key: string, fallback: string) => string | undefined,
) {
  const prefix = 'i18n' in adornment ? adornment.i18n : undefined;
  const message = (role: string, fallback: string) =>
    prefix
      ? (translate?.(`${prefix}.${role}`, fallback) ?? fallback)
      : fallback;
  const label =
    adornment.kind === 'text'
      ? message('text', adornment.text)
      : adornment.decorative
        ? ''
        : message('label', adornment.label ?? '');
  const tooltip =
    'tooltip' in adornment && adornment.tooltip
      ? message('tooltip', adornment.tooltip)
      : '';
  const glyph =
    adornment.kind === 'icon' ? adornmentGlyphs.get(adornment.icon) : undefined;
  return { label, tooltip, glyph };
}
