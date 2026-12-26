/**
 * Platzierung eines eingefügten Bildes auf einer Folie.
 *
 * Im Desktop öffnet GenOffice dazu einen Dateidialog im Hauptprozess
 * (`slides:insert-image`). Im Browser gibt es den nicht — die Brücke wählt die
 * Datei lokal und schickt die Bytes an `slides:add-image-bytes`. Die Formel
 * hier ist dieselbe wie in slides-main.ts: höchstens halb so groß wie die
 * Folie, zentriert, Seitenverhältnis erhalten.
 */

const KNOWN_EXTS = new Set(["png", "jpg", "jpeg", "gif", "bmp", "webp", "tif", "tiff"]);

const MIME_TO_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpeg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/bmp": "bmp",
  "image/tiff": "tiff",
};

export function imageExtension(fileName: string, mimeType?: string): string {
  const fromName = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (KNOWN_EXTS.has(fromName)) return fromName;
  return MIME_TO_EXT[mimeType ?? ""] ?? "jpg";
}

export function placeInsertedImage(
  natural: { width: number; height: number },
  slide: { widthPx: number; heightPx: number },
): { xPx: number; yPx: number; wPx: number; hPx: number } {
  const nw = Math.max(natural.width, 1);
  const nh = Math.max(natural.height, 1);
  const scale = Math.min(slide.widthPx / 2 / nw, slide.heightPx / 2 / nh);
  const wPx = Math.max(1, Math.round(nw * scale));
  const hPx = Math.max(1, Math.round(nh * scale));
  return {
    xPx: Math.round((slide.widthPx - wPx) / 2),
    yPx: Math.round((slide.heightPx - hPx) / 2),
    wPx,
    hPx,
  };
}
