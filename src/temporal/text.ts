function offsetPatternPart(part: string): string {
  if (/^ZZ?$/.test(part)) return '(Z|[+-]\\d{2}:?\\d{2})';
  if (part.startsWith('[')) {
    return part.slice(1, -1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  return part ? '.*?' : '';
}

function offsetMinutes(offset: string): number | null {
  if (offset === 'Z') return 0;
  const digits = offset.replace(':', '');
  const hours = Number(digits.slice(1, 3));
  const minutes = Number(digits.slice(3, 5));
  if (hours > 23 || minutes > 59) return null;
  return (hours * 60 + minutes) * (offset.startsWith('-') ? -1 : 1);
}

interface TemporalTextValue<Value> {
  utc(): Value;
  add(minutes: number, unit: 'minute'): Value;
  format(pattern: string): string;
}

/** Compare wall-clock text in its entered offset and leave the parsed value intact. */
export function matchesTemporalText<Value extends TemporalTextValue<Value>>(
  data: string,
  format: string,
  parsed: Value,
  formatValue: (value: Value, pattern: string) => string = (value, pattern) =>
    value.format(pattern),
): boolean {
  const parts = format.split(/(\[[^\]]*\]|ZZ?)/g);
  const offsetTokens = parts.filter((part) => /^ZZ?$/.test(part));
  if (!offsetTokens.length) return formatValue(parsed, format) === data;
  if (offsetTokens.length !== 1) return false;

  const pattern = parts.map(offsetPatternPart).join('');
  const match = data.match(new RegExp('^' + pattern + '$'));
  if (!match) return false;
  const offset = match[1];
  const minutes = offsetMinutes(offset);
  if (minutes === null) return false;

  // Compare wall-clock fields in the entered offset without changing the
  // parsed instant returned to the existing storage-formatting path.
  const comparison = parsed.utc().add(minutes, 'minute');
  const comparisonFormat = format.replace(/\[[^\]]*\]|ZZ?/g, (token) =>
    /^ZZ?$/.test(token) ? '[' + offset + ']' : token,
  );
  return formatValue(comparison, comparisonFormat) === data;
}

/** Match the first accepted format while keeping the renderer's parser and locale. */
export function createTemporalTextParser<Value>(
  parseCandidate: (data: string, format: string) => Value | null | undefined,
) {
  return (
    data: string | null | undefined,
    formats: string | readonly string[],
  ): Value | null => {
    if (typeof data !== 'string' || !data) return null;
    for (const format of typeof formats === 'string' ? [formats] : formats) {
      const parsed = parseCandidate(data, format);
      if (parsed != null) return parsed;
    }
    return null;
  };
}
