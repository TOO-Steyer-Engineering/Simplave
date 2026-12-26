/**
 * Zentrale Passwort-Richtlinie fuer EasyERP.
 *
 * Bewusst an aktuellen Empfehlungen (NIST SP 800-63B) orientiert:
 *  - Laenge zaehlt mehr als erzwungene Zeichenklassen.
 *  - Keine erzwungenen Sonderzeichen/Ziffern, aber alle erlaubt.
 *  - Leerzeichen erlaubt (Passphrasen).
 *  - Kein regelmaessiger Wechselzwang – nur bei Verdacht/Leak.
 *  - Abgleich gegen bekannte/geleakte Passwoerter (Have I Been Pwned,
 *    k-Anonymity – es wird nie das ganze Passwort/der ganze Hash gesendet).
 *
 * Dieses Modul ist absichtlich frei von Server-/Client-spezifischen Imports,
 * damit Validierung und Generator auf beiden Seiten genutzt werden koennen.
 */

/** Minimale Passwortlaenge (Zeichen). */
export const PASSWORD_MIN_LENGTH = 12;

/** Empfohlene Mindestlaenge fuer generierte Passwoerter. */
export const PASSWORD_RECOMMENDED_LENGTH = 16;

/**
 * Maximale Passwortlaenge. >= 64 ist Pflicht (Passphrasen); wir erlauben 128,
 * um DoS ueber extrem lange Eingaben zu vermeiden.
 */
export const PASSWORD_MAX_LENGTH = 128;

export type PasswordPolicyCode =
  | "ok"
  | "too_short"
  | "too_long";

/**
 * Synchron pruefbare Regeln (Laenge). Der Leak-Abgleich erfolgt separat in
 * {@link isPasswordLeaked}, da er einen (optionalen) Netzwerkaufruf benoetigt.
 */
export function validatePasswordPolicy(password: string): PasswordPolicyCode {
  if (password.length < PASSWORD_MIN_LENGTH) return "too_short";
  if (password.length > PASSWORD_MAX_LENGTH) return "too_long";
  return "ok";
}

const GENERATOR_ALPHABET =
  // Ambiguose Zeichen (0/O, 1/l/I) bewusst entfernt – bessere Lesbarkeit.
  "abcdefghijkmnopqrstuvwxyz" +
  "ABCDEFGHJKLMNPQRSTUVWXYZ" +
  "23456789" +
  "!@#$%^&*()-_=+[]{}";

function randomInt(maxExclusive: number): number {
  // Unverzerrtes Ziehen via Rejection-Sampling auf crypto.getRandomValues.
  const limit = Math.floor(0xffffffff / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);
  let value = 0;
  do {
    crypto.getRandomValues(buf);
    value = buf[0];
  } while (value >= limit);
  return value % maxExclusive;
}

/**
 * Erzeugt ein starkes Zufallspasswort, das die Richtlinie sicher erfuellt.
 * Nutzt eine kryptographisch sichere Zufallsquelle.
 */
export function generateSecurePassword(
  length: number = PASSWORD_RECOMMENDED_LENGTH,
): string {
  const target = Math.min(
    Math.max(length, PASSWORD_RECOMMENDED_LENGTH),
    PASSWORD_MAX_LENGTH,
  );
  const chars: string[] = [];
  for (let i = 0; i < target; i += 1) {
    chars.push(GENERATOR_ALPHABET[randomInt(GENERATOR_ALPHABET.length)]);
  }
  return chars.join("");
}

async function sha1Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-1", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

/**
 * Prueft via Have-I-Been-Pwned (k-Anonymity), ob das Passwort in bekannten
 * Leaks auftaucht. Es werden nur die ersten 5 Hex-Zeichen des SHA-1-Hashes
 * uebertragen; der Rest wird lokal abgeglichen.
 *
 * Best-effort: Schlaegt der Aufruf fehl (z. B. keine Internet-Verbindung in
 * einer Self-Hosted-Umgebung), wird `false` zurueckgegeben, damit die
 * Einrichtung nicht blockiert. Der Aufrufer kann das Ergebnis daher nur als
 * "bekannt geleakt" (true) hart bewerten.
 */
export async function isPasswordLeaked(password: string): Promise<boolean> {
  try {
    const hex = await sha1Hex(password);
    const prefix = hex.slice(0, 5);
    const suffix = hex.slice(5);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500);

    const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      signal: controller.signal,
      headers: { "Add-Padding": "true" },
    }).finally(() => clearTimeout(timeout));

    if (!res.ok) return false;

    const body = await res.text();
    for (const line of body.split("\n")) {
      const [lineSuffix, countRaw] = line.trim().split(":");
      if (lineSuffix === suffix) {
        const count = Number.parseInt(countRaw ?? "0", 10);
        return Number.isFinite(count) && count > 0;
      }
    }
    return false;
  } catch {
    // Kein Netz / Timeout / Abbruch: nicht blockieren.
    return false;
  }
}
