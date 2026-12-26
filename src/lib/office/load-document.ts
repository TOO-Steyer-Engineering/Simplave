/**
 * Lädt Dokumentbytes für das Office-Workspace (Client).
 */

import type { OfficeOpenSpec } from "./open-href";
import { resolveOfficeContentUrl } from "./open-href";
import { OFFICE_MAX_BYTES, isAllowedOfficeContentUrl } from "./content-url";

export async function loadOfficeDocumentBytes(spec: OfficeOpenSpec): Promise<{
  bytes: ArrayBuffer;
  fileName: string;
  mimeType: string;
}> {
  const url = resolveOfficeContentUrl(spec);
  if (!url || !isAllowedOfficeContentUrl(url)) {
    throw new Error("missing-url");
  }

  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) throw new Error(`http-${res.status}`);
  const lengthHeader = res.headers.get("content-length");
  if (lengthHeader) {
    const length = Number(lengthHeader);
    if (Number.isFinite(length) && length > OFFICE_MAX_BYTES) {
      throw new Error("too-large");
    }
  }
  const bytes = await res.arrayBuffer();
  if (bytes.byteLength > OFFICE_MAX_BYTES) {
    throw new Error("too-large");
  }
  return {
    bytes,
    fileName:
      spec.fileName ||
      fileNameFromDisposition(res.headers.get("content-disposition")) ||
      fileNameFromUrl(url) ||
      "document",
    mimeType: spec.mimeType || res.headers.get("content-type") || "application/octet-stream",
  };
}

function fileNameFromDisposition(header: string | null): string | null {
  if (!header) return null;
  const utf = header.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf?.[1]) {
    try {
      return decodeURIComponent(utf[1]);
    } catch {
      return utf[1];
    }
  }
  const plain = header.match(/filename="?([^";]+)"?/i);
  return plain?.[1] ?? null;
}

function fileNameFromUrl(url: string): string | null {
  try {
    const path = url.startsWith("/") ? url : new URL(url).pathname;
    const base = path.split("/").pop();
    return base ? decodeURIComponent(base.split("?")[0] ?? base) : null;
  } catch {
    return null;
  }
}
