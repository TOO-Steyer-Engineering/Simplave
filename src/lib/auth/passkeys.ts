/**
 * Reine Helfer für Passkeys (WebAuthn), ohne Server-Abhängigkeiten — testbar.
 */

export const PASSKEY_RP_NAME = "Simplave";

export type PasskeyRelyingParty = {
  rpID: string;
  origin: string;
};

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/u;

/**
 * Leitet Relying-Party-ID und erwartete Origin aus dem Host ab, den der Browser sieht.
 * WebAuthn lehnt IP-Adressen als RP-ID ab; dann gibt es keine RP (null).
 * `SIMPLAVE_PASSKEY_RP_ID` erlaubt eine übergeordnete Domain (z. B. firma.de für app.firma.de).
 */
export function resolvePasskeyRelyingParty(input: {
  host: string | null | undefined;
  proto: string | null | undefined;
  rpIdOverride?: string | null;
}): PasskeyRelyingParty | null {
  const host = String(input.host ?? "").split(",")[0]?.trim().toLowerCase();
  if (!host) return null;
  const hostname = host.startsWith("[") ? host.slice(0, host.indexOf("]") + 1) : host.split(":")[0];
  if (!hostname || IPV4.test(hostname) || hostname.startsWith("[")) return null;

  const proto = String(input.proto ?? "").split(",")[0]?.trim().toLowerCase() || "https";
  const origin = `${proto === "http" ? "http" : "https"}://${host}`;

  const override = String(input.rpIdOverride ?? "").trim().toLowerCase();
  if (override) {
    if (hostname !== override && !hostname.endsWith(`.${override}`)) return null;
    return { rpID: override, origin };
  }
  return { rpID: hostname, origin };
}

/** PostgREST liefert bytea als Hex-String mit `\x`-Präfix. */
export function byteaHexToBytes(value: string): Uint8Array<ArrayBuffer> {
  const hex = value.startsWith("\\x") ? value.slice(2) : value;
  const bytes = new Uint8Array(new ArrayBuffer(hex.length / 2));
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

export function bytesToByteaHex(bytes: Uint8Array): string {
  return `\\x${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

/** Vorschlag für den Passkey-Namen aus dem User-Agent („iPhone“, „Mac“ …). */
export function suggestPasskeyName(userAgent: string | null | undefined): string {
  const ua = String(userAgent ?? "");
  if (/iPhone/u.test(ua)) return "iPhone";
  if (/iPad/u.test(ua)) return "iPad";
  if (/Android/u.test(ua)) return "Android";
  if (/Macintosh|Mac OS X/u.test(ua)) return "Mac";
  if (/Windows/u.test(ua)) return "Windows";
  if (/Linux/u.test(ua)) return "Linux";
  return "Passkey";
}
