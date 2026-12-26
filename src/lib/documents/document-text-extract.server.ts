import "server-only";

import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { choosePdfExtractionMode } from "@/lib/finance/receipt-scan/pdf-extract-mode";
import {
  ReceiptScanBinaryError,
  runReceiptScanExecFile,
} from "@/lib/finance/receipt-scan/receipt-scan-binary";

const IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export type DocumentTextExtractMethod = "pdf_text" | "ocr_tesseract" | "image_ocr";

export type DocumentTextExtractResult = {
  text: string;
  method: DocumentTextExtractMethod;
  pageCount: number;
};

export type DocumentTextExtractOptions = {
  /** Max. Seiten für pdfjs-Textextraktion. */
  maxPdfTextPages?: number;
  /** Max. Seiten für Poppler-Rendering + Tesseract-Fallback. */
  maxPdfRenderPages?: number;
  renderDpi?: number;
  ocrLanguages?: string;
};

const DEFAULT_OPTIONS: Required<DocumentTextExtractOptions> = {
  maxPdfTextPages: 20,
  maxPdfRenderPages: 10,
  renderDpi: 200,
  ocrLanguages: "deu+eng",
};

function imageExtension(mimeType: string): string {
  if (mimeType === "image/png") return "png";
  if (mimeType === "image/webp") return "webp";
  return "jpg";
}

/**
 * pdfjs sucht seinen Worker neben dem gebündelten Server-Chunk und findet ihn dort nicht
 * (dev: „Setting up fake worker failed“). Der Pfad wird zur Laufzeit aus node_modules aufgelöst,
 * nicht vom Bundler; Client-Viewer bleiben unberührt.
 */
async function ensurePdfWorker(pdfjs: { GlobalWorkerOptions: { workerSrc: string } }) {
  // Bevorzugt: Worker-Modul direkt übergeben (globalThis.pdfjsWorker). pdfjs nimmt es dann im
  // Hauptthread und lädt nichts nach – funktioniert gebündelt (webpack) wie in dev.
  const g = globalThis as { pdfjsWorker?: unknown };
  if (!g.pdfjsWorker) {
    try {
      g.pdfjsWorker = await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
      return;
    } catch {
      // weiter mit dem Dateipfad
    }
  } else {
    return;
  }
  if (pdfjs.GlobalWorkerOptions.workerSrc.startsWith("file:")) return;
  try {
    const runtimeRequire = createRequire(join(process.cwd(), "package.json"));
    pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(
      runtimeRequire.resolve("pdfjs-dist/legacy/build/pdf.worker.mjs"),
    ).href;
  } catch {
    // Ohne Auflösung bleibt pdfjs bei seinem Standard.
  }
}

/** Textebene eines PDFs extrahieren (pdfjs, ohne Rendering). */
export async function extractPdfText(
  buffer: Buffer,
  maxPages = DEFAULT_OPTIONS.maxPdfTextPages,
): Promise<{ text: string; pageCount: number }> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  await ensurePdfWorker(pdfjs);
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(buffer),
    isEvalSupported: false,
    useSystemFonts: true,
  }).promise;
  try {
    const parts: string[] = [];
    const pageCount = Math.min(doc.numPages, maxPages);
    for (let i = 1; i <= pageCount; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ");
      parts.push(pageText);
    }
    return {
      text: parts.join("\n").replace(/\s+/gu, " ").trim(),
      pageCount,
    };
  } finally {
    await doc.destroy().catch(() => undefined);
  }
}

export async function renderPdfPageImages(
  buffer: Buffer,
  options?: Pick<DocumentTextExtractOptions, "maxPdfRenderPages" | "renderDpi">,
): Promise<Buffer[]> {
  const maxPages = options?.maxPdfRenderPages ?? DEFAULT_OPTIONS.maxPdfRenderPages;
  const dpi = options?.renderDpi ?? DEFAULT_OPTIONS.renderDpi;
  const dir = await mkdtemp(join(tmpdir(), "easyerp-pdf-"));
  try {
    const input = join(dir, "input.pdf");
    const prefix = join(dir, "page");
    await writeFile(input, buffer);
    await runReceiptScanExecFile("pdftoppm", [
      "-jpeg",
      "-f",
      "1",
      "-l",
      String(maxPages),
      "-r",
      String(dpi),
      input,
      prefix,
    ]);
    const names = (await readdir(dir))
      .filter((name) => /^page-\d+\.jpg$/iu.test(name))
      .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
    const pages: Buffer[] = [];
    for (const name of names) {
      pages.push(await readFile(join(dir, name)));
    }
    if (pages.length === 0) {
      throw new ReceiptScanBinaryError(
        "pdf_render_failed",
        "Das PDF konnte nicht in Bilder gewandelt werden.",
      );
    }
    return pages;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function ocrImageBuffer(
  buffer: Buffer,
  mimeType: string,
  languages = DEFAULT_OPTIONS.ocrLanguages,
): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "easyerp-ocr-"));
  try {
    const input = join(dir, `img.${imageExtension(mimeType)}`);
    await writeFile(input, buffer);
    const { stdout } = await runReceiptScanExecFile("tesseract", [
      input,
      "stdout",
      "-l",
      languages,
      "--psm",
      "6",
    ]);
    return stdout.trim();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/**
 * Universelle Textextraktion: pdfjs für digitale PDFs, Poppler+Tesseract als Fallback.
 * Bilder werden direkt per Tesseract gelesen.
 */
export async function extractDocumentText(
  buffer: Buffer,
  mimeType: string,
  options?: DocumentTextExtractOptions,
): Promise<DocumentTextExtractResult> {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  if (IMAGE_MIME_TYPES.has(mimeType)) {
    const text = await ocrImageBuffer(buffer, mimeType, opts.ocrLanguages);
    return { text, method: "image_ocr", pageCount: 1 };
  }

  if (mimeType === "application/pdf") {
    // pdfjs kann auf dem Server scheitern (Worker, kaputte Textebene): dann gleich OCR über
    // Poppler + Tesseract statt den ganzen Beleg aufzugeben.
    const pdf = await extractPdfText(buffer, opts.maxPdfTextPages).catch((error: unknown) => {
      console.warn("[document-text] pdfjs failed, falling back to OCR", error);
      return { text: "", pageCount: 0 };
    });
    if (choosePdfExtractionMode(pdf.text) === "text") {
      return { text: pdf.text, method: "pdf_text", pageCount: pdf.pageCount };
    }

    const pages = await renderPdfPageImages(buffer, opts);
    const parts: string[] = [];
    for (const page of pages) {
      parts.push(await ocrImageBuffer(page, "image/jpeg", opts.ocrLanguages));
    }
    return {
      text: parts.join("\n\n").trim(),
      method: "ocr_tesseract",
      pageCount: pages.length,
    };
  }

  throw new ReceiptScanBinaryError(
    "ocr_failed",
    `Nicht unterstützter Dateityp: ${mimeType}`,
  );
}

/** Prüft, ob Tesseract und Poppler auf dem Host verfügbar sind. */
export async function checkDocumentExtractBinaries(): Promise<{
  tesseract: boolean;
  poppler: boolean;
}> {
  const check = async (cmd: string, args: readonly string[]) => {
    try {
      await runReceiptScanExecFile(cmd, args, { timeout: 5_000 });
      return true;
    } catch (err) {
      if (err instanceof ReceiptScanBinaryError && err.code === "ocr_unavailable") {
        return false;
      }
      return true;
    }
  };
  const [tesseract, poppler] = await Promise.all([
    check("tesseract", ["--version"]),
    check("pdftoppm", ["-v"]),
  ]);
  return { tesseract, poppler };
}
