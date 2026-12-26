import { toBase64 } from "lib0/buffer.js";
import { describe, expect, it } from "vitest";
import { isValidBlobKey } from "@/lib/notes/blocksuite-blobs";

/** Gleiche Umwandlung wie @blocksuite/global sha(): Base64url inkl. Padding. */
function blockSuiteBlobKey(hashBytes: Uint8Array): string {
  return toBase64(hashBytes).replace(/\+/g, "-").replace(/\//g, "_");
}

describe("isValidBlobKey", () => {
  it("akzeptiert den SHA-256-Schlüssel, den BlockSuite beim Bild-Upload sendet", () => {
    const key = blockSuiteBlobKey(new Uint8Array(32).fill(7));
    expect(key.endsWith("=")).toBe(true);
    expect(isValidBlobKey(key)).toBe(true);
  });

  it("lehnt Pfad-Ausbruch und leere Schlüssel ab", () => {
    expect(isValidBlobKey("../secret")).toBe(false);
    expect(isValidBlobKey("a/b")).toBe(false);
    expect(isValidBlobKey("")).toBe(false);
    expect(isValidBlobKey("a".repeat(129))).toBe(false);
  });
});
