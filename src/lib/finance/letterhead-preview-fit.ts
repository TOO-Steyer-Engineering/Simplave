/** CSS-Pixel einer DIN-A4-Seite bei 96 dpi. */
export const A4_WIDTH_PX = (210 * 96) / 25.4;
export const A4_HEIGHT_PX = (297 * 96) / 25.4;

/** Eine Seite soll in die Fläche passen, nie größer als die echte A4-Seite. */
export function fitPreviewScale(
  availableWidth: number,
  availableHeight: number,
  pageWidth = A4_WIDTH_PX,
  pageHeight = A4_HEIGHT_PX,
): number {
  if (availableWidth <= 0 || availableHeight <= 0 || pageWidth <= 0 || pageHeight <= 0) return 1;
  return Math.min(1, availableWidth / pageWidth, availableHeight / pageHeight);
}

/**
 * Verteilt Blockhöhen auf Seiten. Ein Block, der allein höher als die Seite ist,
 * bleibt auf einer eigenen Seite.
 */
export function packBlockHeights(heights: number[], capacity: number): number[][] {
  if (heights.length === 0) return [];
  if (capacity <= 0) return [heights.map((_, index) => index)];
  const pages: number[][] = [];
  let current: number[] = [];
  let used = 0;
  for (let index = 0; index < heights.length; index += 1) {
    const height = heights[index] ?? 0;
    if (current.length > 0 && used + height > capacity) {
      pages.push(current);
      current = [index];
      used = height;
      continue;
    }
    current.push(index);
    used += height;
  }
  if (current.length > 0) pages.push(current);
  return pages;
}
