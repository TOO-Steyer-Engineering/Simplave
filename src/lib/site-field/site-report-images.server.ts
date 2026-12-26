import "server-only";

/**
 * Bilder für den Tagesbericht: nach EXIF gedreht, auf eine Kante verkleinert, als JPEG.
 * Ohne sharp (oder bei kaputten Dateien) bleibt das Original.
 */
export async function prepareReportImage(
  data: Uint8Array,
  maxEdge = 1200,
): Promise<{ data: Uint8Array; width: number; height: number } | null> {
  try {
    const sharp = (await import("sharp")).default;
    const out = await sharp(Buffer.from(data))
      .rotate()
      .resize({ width: maxEdge, height: maxEdge, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 78, mozjpeg: true })
      .toBuffer({ resolveWithObject: true });
    return { data: new Uint8Array(out.data), width: out.info.width, height: out.info.height };
  } catch {
    return null;
  }
}
