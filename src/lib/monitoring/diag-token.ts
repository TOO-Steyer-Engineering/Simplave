import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** Neues Diagnose-Token: Klartext nur zum einmaligen Anzeigen, gespeichert wird der Hash. */
export function generateDiagToken(): { token: string; hash: string } {
  const token = `sdiag_${randomBytes(32).toString("base64url")}`;
  return { token, hash: hashDiagToken(token) };
}

export function hashDiagToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** Bearer-Header gegen den gespeicherten Hash prüfen (zeitkonstant). */
export function diagTokenMatches(header: string | null, storedHash: string | null | undefined): boolean {
  if (!header || !storedHash) return false;
  const match = header.match(/^Bearer\s+(\S+)$/iu);
  if (!match) return false;
  const given = Buffer.from(hashDiagToken(match[1]), "hex");
  const expected = Buffer.from(storedHash, "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}
