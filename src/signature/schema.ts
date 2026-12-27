interface SignatureSchema {
  contentEncoding?: unknown;
  format?: string;
}

export const signatureRendererRank = 4;

/** Encoded file schemas retain their file renderer when signature is requested. */
export function canCaptureSignature(schema: SignatureSchema): boolean {
  return (
    schema.contentEncoding === undefined &&
    schema.format !== 'byte' &&
    schema.format !== 'binary'
  );
}
