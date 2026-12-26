import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";

/** Schriftkette für alle PDFs: Latein, Latein erweitert (Polnisch), Kyrillisch. */
export const INTER_FONT_FAMILIES = ["Inter", "InterExt", "InterCyr", "sans-serif"];

let cache: Promise<{ name: string; weight: 400 | 600 | 700; data: Buffer }[]> | null = null;

export function loadInterFonts() {
  cache ??= (async () => {
    const dir = path.join(process.cwd(), "node_modules/@fontsource/inter/files");
    const families = [
      ["Inter", "latin"],
      ["InterExt", "latin-ext"],
      ["InterCyr", "cyrillic"],
    ] as const;
    const weights = [400, 600, 700] as const;
    return Promise.all(
      families.flatMap(([name, subset]) =>
        weights.map(async (weight) => ({
          name,
          weight,
          data: await readFile(path.join(dir, `inter-${subset}-${weight}-normal.woff`)),
        })),
      ),
    );
  })();
  return cache;
}

/** Belege: Arimo (gleiche Zeichenbreiten wie Arial, OFL) zuerst, Inter als Ersatz für fehlende Zeichen. */
export const DOCUMENT_FONT_FAMILIES = ["Arimo", "ArimoExt", "ArimoCyr", ...INTER_FONT_FAMILIES];

let documentCache: Promise<{ name: string; weight: 400 | 600 | 700; data: Buffer }[]> | null = null;

export function loadDocumentFonts() {
  documentCache ??= (async () => {
    const dir = path.join(process.cwd(), "src/lib/pdf/fonts/arimo");
    const families = [
      ["Arimo", "latin"],
      ["ArimoExt", "latin-ext"],
      ["ArimoCyr", "cyrillic"],
    ] as const;
    const arimo = await Promise.all(
      families.flatMap(([name, subset]) =>
        ([400, 700] as const).map(async (weight) => ({
          name,
          weight,
          data: await readFile(path.join(dir, `arimo-${subset}-${weight}-normal.woff`)),
        })),
      ),
    );
    return [...arimo, ...(await loadInterFonts())];
  })();
  return documentCache;
}
