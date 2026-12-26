/**
 * Farben des simplave-Logos aus der Themenfarbe. Beim Standard-Blau bleibt das Logo exakt wie
 * gezeichnet; bei einer Firmenfarbe stehen die Blautöne des Logos im selben Verhältnis zu ihr
 * (kräftig, dunkel, hell). Grau- und Weißtöne bleiben unverändert.
 */

/** Blautöne in den Logo-Dateien unter public/. */
export const BRAND_LOGO_ORIGINAL = {
  /** Hexagon, Haus (simplave-mark.svg, Login-Animation). */
  primary: "#2F6FA8",
  /** Wortmarke „simpl“ auf hellem Grund. */
  deep: "#26486C",
  /** Wortmarke „ave“, Linien; helle Variante auf dunklem Grund. */
  soft: "#9FB3C8",
  /** Hexagon der dunklen Variante (simplave-mark-light.svg). */
  deepOnDark: "#1F4464",
} as const;

export type BrandLogoColorKey = keyof typeof BRAND_LOGO_ORIGINAL;
export type BrandLogoColors = Record<BrandLogoColorKey, string>;

const DEFAULT_THEME_PRIMARY = "#5980a6";

export const BRAND_LOGO_CSS_VAR: Record<BrandLogoColorKey, string> = {
  primary: "--brand-logo-primary",
  deep: "--brand-logo-deep",
  soft: "--brand-logo-soft",
  deepOnDark: "--brand-logo-deep-on-dark",
};

function normalize(hex: string | null | undefined): string | null {
  let raw = (hex ?? "").trim();
  try {
    raw = decodeURIComponent(raw); // Cookie-Wert kommt als %23rrggbb
  } catch {
    /* kein gültiges Escape: so lassen */
  }
  const m = raw.match(/^#?([0-9a-f]{6})$/i);
  return m ? `#${m[1].toLowerCase()}` : null;
}

function mix(a: string, b: string, share: number): string {
  const pa = [1, 3, 5].map((i) => Number.parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => Number.parseInt(b.slice(i, i + 2), 16));
  return `#${pa
    .map((v, i) => Math.round(v * share + pb[i] * (1 - share)))
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")}`;
}

export function brandLogoColors(themePrimary: string | null | undefined): BrandLogoColors {
  const hex = normalize(themePrimary);
  if (!hex || hex === DEFAULT_THEME_PRIMARY) return { ...BRAND_LOGO_ORIGINAL };
  return {
    primary: mix(hex, "#000000", 0.82),
    deep: mix(hex, "#000000", 0.52),
    soft: mix(hex, "#ffffff", 0.5),
    deepOnDark: mix(hex, "#000000", 0.45),
  };
}

/** CSS-Variablen für :root (siehe effectiveThemeToDomPropertyMap). */
export function brandLogoCssVars(themePrimary: string | null | undefined): Record<string, string> {
  const colors = brandLogoColors(themePrimary);
  return Object.fromEntries(
    (Object.keys(BRAND_LOGO_CSS_VAR) as BrandLogoColorKey[]).map((key) => [BRAND_LOGO_CSS_VAR[key], colors[key]]),
  );
}

/** Die Blautöne einer Logo-SVG durch feste Farben ersetzen (Login-Seite, serverseitig). */
export function recolorBrandSvg(svg: string, colors: BrandLogoColors): string {
  let out = svg;
  for (const key of Object.keys(BRAND_LOGO_ORIGINAL) as BrandLogoColorKey[]) {
    out = out.replace(new RegExp(BRAND_LOGO_ORIGINAL[key], "gi"), colors[key]);
  }
  return out;
}

/**
 * Die Blautöne einer Logo-SVG an CSS-Variablen hängen (In-App, folgt der Themenfarbe ohne Neuladen).
 * Präsentationsattribute kennen kein var(), darum werden sie zu style-Angaben.
 */
export function bindBrandSvgToCssVars(svg: string): string {
  let out = svg;
  for (const key of Object.keys(BRAND_LOGO_ORIGINAL) as BrandLogoColorKey[]) {
    const original = BRAND_LOGO_ORIGINAL[key];
    for (const attr of ["fill", "stroke"]) {
      out = out.replace(
        new RegExp(`${attr}="${original}"`, "gi"),
        `style="${attr}:var(${BRAND_LOGO_CSS_VAR[key]},${original})"`,
      );
    }
  }
  return out;
}

/** Ids einer eingebetteten SVG eindeutig machen (mehrere Logos auf einer Seite). */
export function prefixSvgIds(svg: string, prefix: string): string {
  const safe = prefix.replace(/[^a-zA-Z0-9_-]/g, "");
  return svg
    .replace(/\sid="([^"]+)"/g, (_m, id: string) => ` id="${safe}-${id}"`)
    .replace(/url\(#([^)]+)\)/g, (_m, id: string) => `url(#${safe}-${id})`)
    .replace(/href="#([^"]+)"/g, (_m, id: string) => `href="#${safe}-${id}"`);
}
