export function isBlankSignaturePng(bytes: Uint8Array): boolean {
  return bytes.byteLength < 500;
}

export function decodeSignaturePngBase64(base64: string): Uint8Array {
  const stripped = base64.replace(/^data:image\/png;base64,/, "");
  const buffer = Buffer.from(stripped, "base64");
  return new Uint8Array(buffer);
}
