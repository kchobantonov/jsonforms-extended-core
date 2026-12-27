import {
  defaultSignatureInk,
  maximumSignatureDimension,
  signatureHeight,
} from './dimensions.js';

const pngPrefix = 'data:image/png;base64,';
const pngHeader = '\x89PNG\r\n\x1a\n\x00\x00\x00\x0dIHDR';
const maxEncodedLength = 2 * 1024 * 1024;
const maxPixels = 4 * 1024 * 1024;

export function isSignatureImage(value: unknown): value is string {
  if (
    typeof value !== 'string' ||
    value.length > maxEncodedLength ||
    !value.startsWith(pngPrefix)
  ) {
    return false;
  }
  const payload = value.slice(pngPrefix.length);
  if (
    payload.length < 44 ||
    payload.length % 4 !== 0 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(payload)
  ) {
    return false;
  }
  const header = atob(payload.slice(0, 32));
  if (!header.startsWith(pngHeader)) return false;
  const bytes = Uint8Array.from(header, (character) => character.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  return (
    width > 0 &&
    height > 0 &&
    width <= maximumSignatureDimension &&
    height <= maximumSignatureDimension &&
    width * height <= maxPixels
  );
}

/** Treat only small transparent images made of default ink as a themeable silhouette. */
export function hasDefaultSignatureInk(image: HTMLImageElement): boolean {
  const { naturalWidth: width, naturalHeight: height } = image;
  if (
    !width ||
    !height ||
    width > maximumSignatureDimension ||
    height > signatureHeight
  ) {
    return false;
  }
  try {
    const canvas = image.ownerDocument.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return false;
    context.drawImage(image, 0, 0);
    let hasInk = false;
    let hasTransparency = false;
    const pixels = context.getImageData(0, 0, width, height).data;
    const red = parseInt(defaultSignatureInk.slice(1, 3), 16);
    const green = parseInt(defaultSignatureInk.slice(3, 5), 16);
    const blue = parseInt(defaultSignatureInk.slice(5, 7), 16);
    for (let i = 0; i < pixels.length; i += 4) {
      const alpha = pixels[i + 3];
      if (alpha === 0) {
        hasTransparency = true;
        continue;
      }
      // Repeated antialiasing and premultiplication can round edge colors.
      const tolerance = 4 * 255;
      if (
        Math.abs(pixels[i] - red) * alpha > tolerance ||
        Math.abs(pixels[i + 1] - green) * alpha > tolerance ||
        Math.abs(pixels[i + 2] - blue) * alpha > tolerance
      ) {
        return false;
      }
      hasInk = true;
    }
    return hasInk && hasTransparency;
  } catch {
    return false;
  }
}
