import { defaultSignatureInk } from './dimensions.js';

export interface SignaturePen {
  color: string;
  width: number;
  background?: string;
  themedInk: boolean;
}

function opaqueColor(value: unknown): string | undefined {
  return typeof value === 'string' &&
    /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value)
    ? value
    : undefined;
}

export function resolveSignaturePen(
  options: Record<string, unknown>,
): SignaturePen {
  const color = opaqueColor(options.signaturePenColor);
  const background = opaqueColor(options.signatureBackgroundColor);
  const width = options.signatureStrokeWidth;
  return {
    color: color ?? defaultSignatureInk,
    width: typeof width === 'number' && width >= 1 && width <= 12 ? width : 3,
    background,
    themedInk: !color && !background,
  };
}
