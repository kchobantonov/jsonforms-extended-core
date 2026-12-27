export const signatureHeight = 240;
export const defaultSignatureInk = '#182230';
export const maximumSignatureDimension = 4096;

const fallbackWidth = 640;

export function signatureCanvasSize(displayWidth: number) {
  const width = displayWidth || fallbackWidth;
  const scale = Math.min(1, maximumSignatureDimension / width);
  return {
    width: Math.round(width * scale),
    height: Math.max(1, Math.round(signatureHeight * scale)),
  };
}
