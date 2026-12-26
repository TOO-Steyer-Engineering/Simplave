import "server-only";

import { render } from "takumi-pdf";

import { dropTrailingBlankPages } from "@/lib/pdf/drop-blank-pages";

import { loadPublicBrandingLogo } from "@/lib/company/branding-public-media.server";
import { printHtmlWithGotenberg } from "@/lib/pdf/gotenberg.server";
import { normalizeHtmlForPdf, prepareHtmlForChrome } from "@/lib/pdf/html-print-normalize";
import { DOCUMENT_FONT_FAMILIES, loadDocumentFonts } from "@/lib/pdf/inter-fonts.server";

import { loadFinanceDocumentRender } from "./finance-document-preview.server";
import { footerMarginPx, gotenbergFooterHtml, pageMarginFromHtml, pdfFileStem } from "./finance-document-pdf";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TIMEOUT_MS = 5000;

export type FinanceDocumentPdf = { bytes: Uint8Array; fileName: string };

async function fetchImage(src: string): Promise<Uint8Array | null> {
  try {
    const res = await fetch(src, { signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS) });
    if (!res.ok || !(res.headers.get("content-type") ?? "").startsWith("image/")) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    return buf.byteLength <= MAX_IMAGE_BYTES ? buf : null;
  } catch {
    return null;
  }
}

function dataUriBytes(src: string): Uint8Array | null {
  const match = src.match(/^data:image\/[a-z0-9.+-]+;base64,(.+)$/i);
  if (!match) return null;
  try {
    return new Uint8Array(Buffer.from(match[1], "base64"));
  } catch {
    return null;
  }
}

type ResolvedImage = { data: Uint8Array; mime: string };

function sniffMime(data: Uint8Array): string {
  if (data[0] === 0x89 && data[1] === 0x50) return "image/png";
  if (data[0] === 0xff && data[1] === 0xd8) return "image/jpeg";
  if (data[0] === 0x47 && data[1] === 0x49) return "image/gif";
  if (data[0] === 0x52 && data[1] === 0x49 && data[8] === 0x57) return "image/webp";
  return "image/svg+xml";
}

/**
 * Bilder im Briefpapier auflösen: Firmenlogo direkt aus dem Speicher, Data-URIs dekodiert,
 * sonst nur https-Bilder. Was nicht lädt, wird entfernt.
 */
async function loadImages(html: string, tenantId: string, logoUrl: string | null) {
  const found = new Map<string, ResolvedImage | null>();
  const sources = [...html.matchAll(/<img\b[^>]*?\bsrc\s*=\s*"([^"]*)"/gi)].map((m) => m[1]);
  for (const raw of sources) {
    if (found.has(raw)) continue;
    const src = raw.replaceAll("&amp;", "&").trim();
    let data: Uint8Array | null = null;
    if (src.startsWith("data:")) data = dataUriBytes(src);
    else if (logoUrl && src === logoUrl) {
      const logo = await loadPublicBrandingLogo(tenantId).catch(() => null);
      data = logo ? new Uint8Array(await logo.body.arrayBuffer()) : null;
    } else if (src.startsWith("https://")) data = await fetchImage(src);
    found.set(raw, data ? { data, mime: sniffMime(data) } : null);
  }
  return found;
}

function replaceImages(html: string, found: Map<string, ResolvedImage | null>, toSrc: (raw: string, img: ResolvedImage) => string) {
  return html.replace(/<img\b[^>]*?\bsrc\s*=\s*"([^"]*)"[^>]*>/gi, (tag, src: string) => {
    const img = found.get(src);
    return img ? tag.replace(`"${src}"`, `"${toSrc(src, img)}"`) : "";
  });
}

function dataUri(img: ResolvedImage) {
  return `data:${img.mime};base64,${Buffer.from(img.data).toString("base64")}`;
}

/** Beleg als PDF aus demselben Briefpapier-HTML wie die Vorschau: Chrome (Gotenberg), sonst takumi. */
export async function renderFinanceDocumentPdf(kind: string, documentId: string): Promise<FinanceDocumentPdf | null> {
  const doc = await loadFinanceDocumentRender(kind, documentId);
  if (!doc) return null;
  const fileName = `${pdfFileStem(doc.typeLabel, doc.number)}.pdf`;
  const title = [doc.typeLabel, doc.number].filter(Boolean).join(" ");
  const { margin, html: withoutPageRule } = pageMarginFromHtml(doc.pdfHtml);
  const images = await loadImages(`${withoutPageRule}${doc.footerHtml ?? ""}`, doc.tenantId, doc.logoUrl);

  const chrome = await printHtmlWithGotenberg({
    html: replaceImages(prepareHtmlForChrome(withoutPageRule), images, (_, img) => dataUri(img)),
    margin: doc.footerHtml ? { ...margin, bottom: footerMarginPx(margin.bottom, doc.footerHtml) } : margin,
    footerHtml: doc.footerHtml
      ? gotenbergFooterHtml(replaceImages(doc.footerHtml, images, (_, img) => dataUri(img)), margin)
      : undefined,
    title,
  });
  if (chrome) return { bytes: await dropTrailingBlankPages(chrome), fileName };

  const html = replaceImages(normalizeHtmlForPdf(withoutPageRule), images, (raw) => raw);
  // Fußzeile als Seitenband: Rand unten passt sich ihrer Höhe an.
  const footer = doc.footerHtml
    ? `<div style="width:100%;padding:0 ${margin.left}px ${Math.round(margin.bottom / 2)}px ${margin.left}px;font-size:8pt;color:#444">${doc.footerHtml}</div>`
    : undefined;
  const bytes = await render(html, {
    size: "a4",
    margin: footer ? { ...margin, bottom: "auto" } : margin,
    ...(footer ? { footer } : {}),
    fonts: await loadDocumentFonts(),
    fontFamilies: DOCUMENT_FONT_FAMILIES,
    images: [...images].flatMap(([src, img]) => (img ? [{ src, data: img.data }] : [])),
    metadata: { title, creator: "Simplave" },
  });
  return { bytes: await dropTrailingBlankPages(bytes), fileName };
}
