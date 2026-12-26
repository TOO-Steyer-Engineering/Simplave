export type OfficePageSize = "a4" | "a5" | "letter";
export type OfficePageOrientation = "portrait" | "landscape";
export type OfficePageMargin = "normal" | "narrow" | "wide";
export type OfficeWordView = "print" | "web" | "width";

export type OfficePageSetup = {
  size: OfficePageSize;
  orientation: OfficePageOrientation;
  margin: OfficePageMargin;
};

export const DEFAULT_PAGE_SETUP: OfficePageSetup = {
  size: "a4",
  orientation: "portrait",
  margin: "normal",
};

/** Papiermaß in Millimetern, immer Hochformat-Rohmaß. */
const PAGE_MM: Record<OfficePageSize, { w: number; h: number }> = {
  a4: { w: 210, h: 297 },
  a5: { w: 148, h: 210 },
  letter: { w: 215.9, h: 279.4 },
};

/** OOXML-Twips (1 inch = 1440), immer Hochformat-Rohmaß. */
const PAGE_TWIPS: Record<OfficePageSize, { w: number; h: number }> = {
  a4: { w: 11906, h: 16838 },
  a5: { w: 8391, h: 11906 },
  letter: { w: 12240, h: 15840 },
};

const MARGIN_MM: Record<OfficePageMargin, number> = {
  narrow: 12.7,
  normal: 25.4,
  wide: 38.1,
};

const MARGIN_TWIPS: Record<OfficePageMargin, number> = {
  narrow: 720,
  normal: 1440,
  wide: 2160,
};

export function pageSizeMm(setup: OfficePageSetup): { w: number; h: number } {
  const raw = PAGE_MM[setup.size];
  return setup.orientation === "landscape" ? { w: raw.h, h: raw.w } : raw;
}

export function pageMarginMm(setup: OfficePageSetup): number {
  return MARGIN_MM[setup.margin];
}

export function pageSizeTwips(setup: OfficePageSetup): { w: number; h: number; orient?: "landscape" } {
  const raw = PAGE_TWIPS[setup.size];
  if (setup.orientation === "landscape") {
    return { w: raw.h, h: raw.w, orient: "landscape" };
  }
  return { w: raw.w, h: raw.h };
}

export function pageMarginTwips(setup: OfficePageSetup): number {
  return MARGIN_TWIPS[setup.margin];
}

export function inferPageSetupFromTwips(width: number, height: number): OfficePageSetup {
  const landscape = width > height;
  const w = landscape ? height : width;
  const h = landscape ? width : height;
  let size: OfficePageSize = "a4";
  let best = Number.POSITIVE_INFINITY;
  for (const [key, dim] of Object.entries(PAGE_TWIPS) as [OfficePageSize, { w: number; h: number }][]) {
    const dist = Math.abs(dim.w - w) + Math.abs(dim.h - h);
    if (dist < best) {
      best = dist;
      size = key;
    }
  }
  return {
    size,
    orientation: landscape ? "landscape" : "portrait",
    margin: "normal",
  };
}
