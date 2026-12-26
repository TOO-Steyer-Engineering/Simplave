/** Farbpalette für Planungstypen (Admin-Farbe + Kontrasttext, Fallback pro Code). */

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function normalizePlanningHex(raw: string | null | undefined): string | null {
  const s = (raw ?? "").trim();
  if (!s) return null;
  const v = s.startsWith("#") ? s : `#${s}`;
  return HEX_RE.test(v) ? v : null;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const h = normalizePlanningHex(hex);
  if (!h) return null;
  return {
    r: parseInt(h.slice(1, 3), 16),
    g: parseInt(h.slice(3, 5), 16),
    b: parseInt(h.slice(5, 7), 16),
  };
}

function isDarkHex(hex: string): boolean {
  const rgb = hexToRgb(hex);
  if (!rgb) return false;
  const lum = 0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b;
  return lum < 140;
}

/** Fallback-Hintergrund wenn der Admin keine Farbe gesetzt hat (wie alter Split-Kalender). */
export function defaultPlanningColorForCode(code: string): string {
  const k = (code ?? "").toUpperCase();
  if (k === "SICK") return "#FCA5A5";
  if (k === "VACATION") return "#FDE68A";
  if (k === "SITE") return "#93C5FD";
  if (k === "OFFICE") return "#A7F3D0";
  if (k === "HOME_OFFICE") return "#C4B5FD";
  if (k === "TRAINING") return "#FDBA74";
  if (k === "SERVICE_ASSIGNMENT") return "#DDD6FE";
  return "#E5E7EB";
}

export type PlanningTypePalette = {
  bg: string;
  text: string;
  border: string;
};

export function resolvePlanningTypePalette(
  code: string,
  colorHexFromSettings?: string | null
): PlanningTypePalette {
  const bg = normalizePlanningHex(colorHexFromSettings) ?? defaultPlanningColorForCode(code);
  const text = isDarkHex(bg) ? "#FFFFFF" : "#111827";
  return { bg, text, border: "#9CA3AF" };
}
