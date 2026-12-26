/**
 * Firmenfarbe für die Login-Seite: Vor der Anmeldung kennt die App keinen Mandanten.
 * Darum merkt sich der Browser die Farbe des zuletzt aktiven Mandanten in einem Cookie
 * (nur der Farbwert) und die Auth-Seiten tönen Hintergrund und Anmeldeknopf damit.
 */
import { DEFAULT_APP_THEME_PRIMARY, foregroundOnAccent, normalizeHex6 } from "@/lib/theme/effective-theme";

export const LOGIN_BRAND_COOKIE = "simplave_brand";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/** Cookie-Zeile für den Browser; leer setzen löscht (Standardfarbe = kein Cookie). */
export function loginBrandCookieString(primary: string, secure: boolean): string {
  const hex = normalizeHex6(primary);
  const flags = `;path=/;samesite=lax${secure ? ";secure" : ""}`;
  if (!hex || hex === DEFAULT_APP_THEME_PRIMARY) {
    return `${LOGIN_BRAND_COOKIE}=${flags};max-age=0`;
  }
  return `${LOGIN_BRAND_COOKIE}=${encodeURIComponent(hex)}${flags};max-age=${ONE_YEAR_SECONDS}`;
}

function parseHex(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
}

/** Lineare Mischung wie CSS color-mix(in srgb, a share%, b). */
export function mixHex(a: string, b: string, share: number): string {
  const ca = parseHex(a);
  const cb = parseHex(b);
  return `#${ca
    .map((v, i) => Math.round(v * share + cb[i] * (1 - share)))
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")}`;
}

export type LoginBrandColors = {
  /** Heller Akzent im Verlauf (vorher #2f4568). */
  color1: string;
  /** Satte, dunkle Mitte (vorher #0a1638). */
  color2: string;
  /** Fast schwarze Basis (vorher #020610). */
  color3: string;
  ctaBg: string;
  ctaBgHover: string;
  ctaFg: string;
  /** Linkfarbe auf der hellen Login-Karte. */
  link: string;
};

/**
 * Leitet aus der Firmenfarbe dieselbe Stimmung ab wie der blaue Standard: dunkler Grund,
 * die Farbe nur als Tönung. Ohne gültige Farbe: null (Seite bleibt beim Standard).
 */
export function loginBrandColors(raw: string | null | undefined): LoginBrandColors | null {
  const hex = normalizeHex6(raw ?? undefined);
  if (!hex || hex === DEFAULT_APP_THEME_PRIMARY) return null;
  const ctaBg = mixHex(hex, "#000000", 0.88);
  return {
    color1: mixHex(hex, "#1b2027", 0.55),
    color2: mixHex(hex, "#05070b", 0.32),
    color3: mixHex(hex, "#020304", 0.06),
    ctaBg,
    ctaBgHover: mixHex(hex, "#000000", 0.72),
    ctaFg: foregroundOnAccent(ctaBg),
    link: mixHex(hex, "#000000", 0.68),
  };
}
