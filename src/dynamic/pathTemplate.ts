import { isForbiddenDynamicKey } from './dataShape.js';

function pathSegments(source: string): string[] {
  const parts: string[] = [];
  let index = 0;
  const first = /^[A-Za-z_][\w]*/.exec(source);
  if (!first) throw Error('invalid path');
  parts.push(first[0]);
  index += first[0].length;
  while (index < source.length) {
    const rest = source.slice(index);
    if (rest.startsWith('.')) {
      const match = /^[A-Za-z_][\w]*/.exec(rest.slice(1));
      if (!match) throw Error('invalid path');
      parts.push(match[0]);
      index += match[0].length + 1;
    } else if (rest.startsWith('[')) {
      const match = /^\[(\d+)\]/.exec(rest);
      if (match) {
        parts.push(match[1]);
        index += match[0].length;
        continue;
      }
      const quoted = /^\[(['"])((?:\\.|(?!\1)[^\\])*)\1\]/.exec(rest);
      if (!quoted) throw Error('invalid path');
      parts.push(quoted[2].replace(/\\(['"\\])/g, '$1'));
      index += quoted[0].length;
    } else throw Error('invalid path');
  }
  return parts;
}

/** Restricted own-property path grammar: roots, dotted keys, quoted keys and array indices. */
export function dynamicPath(
  source: string,
  roots: Record<string, unknown>,
): unknown {
  let current: unknown = roots;
  for (const part of pathSegments(source)) {
    if (isForbiddenDynamicKey(part)) throw Error('forbidden path');
    if (
      part === 'length' &&
      (typeof current === 'string' || Array.isArray(current))
    ) {
      current = current.length;
      continue;
    }
    if (
      current === null ||
      typeof current !== 'object' ||
      !Object.prototype.hasOwnProperty.call(current, part)
    )
      return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

function templatePathEnd(source: string, start: number): number {
  let close = start;
  let quote: "'" | '"' | undefined;
  let escaped = false;
  for (; close < source.length; close++) {
    const char = source[close];
    if (quote) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === quote) quote = undefined;
    } else if (char === "'" || char === '"') quote = char;
    else if (char === '}') break;
  }
  if (close === source.length) throw Error('unclosed template path');
  return close;
}

function templatePathValue(
  source: string,
  roots: Record<string, unknown>,
): string {
  const value = dynamicPath(source, roots);
  if (value == null || typeof value === 'object')
    throw Error('unresolved template path');
  return String(value);
}

function assertInterpolatedPath(
  result: string,
  substitutions: readonly { start: number; end: number }[],
) {
  const path = result.split(/[?#]/, 1)[0];
  let start = 0;
  for (const segment of path.split('/')) {
    const end = start + segment.length;
    if (
      (segment === '.' || segment === '..') &&
      substitutions.some((part) => part.start <= end && part.end >= start)
    )
      throw Error('unsafe URL path component');
    start = end + 1;
  }
}

export function renderDynamicPathTemplate(
  source: string,
  roots: Record<string, unknown>,
  urlTemplate = false,
): string {
  let result = '';
  const substitutions: { start: number; end: number }[] = [];
  for (let i = 0; i < source.length;) {
    const pair = source.slice(i, i + 2);
    if (pair === '{{' || pair === '}}') {
      result += pair[0];
      i += 2;
      continue;
    }
    if (source[i] !== '{') {
      result += source[i++];
      continue;
    }
    const close = templatePathEnd(source, i + 1);
    const value = templatePathValue(source.slice(i + 1, close), roots);
    const wholeDestination = i === 0 && close === source.length - 1;
    if (urlTemplate && !wholeDestination) {
      const start = result.length;
      result += encodeURIComponent(value);
      substitutions.push({ start, end: result.length });
    } else {
      result += value;
    }
    i = close + 1;
  }
  if (substitutions.length) assertInterpolatedPath(result, substitutions);
  return result;
}
