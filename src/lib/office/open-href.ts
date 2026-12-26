/**
 * Systemweite Office-Öffnungs-URLs (wie Microsoft 365: im ERP, nicht als Download).
 */

import { Routes } from "@/lib/routes";
import { isAllowedOfficeContentUrl, stripDisallowedOfficeQuery } from "./content-url";

export type OfficeSourceKind =
  | "url"
  | "mail"
  | "notes"
  | "invoice"
  | "qualification"
  | "hr"
  | "support"
  | "document";

export type OfficeOpenSpec = {
  source: OfficeSourceKind;
  /** Nur Same-Origin-Allowlist — niemals Signed Storage-URLs. */
  contentUrl?: string | null;
  /** Quell-ID (Mail-/Notiz-Anhang, Rechnung, Qualifikation, HR-Dokument, core.files) */
  id?: string | null;
  /** Zusätzlicher Kontext (z. B. employeeId bei HR) */
  contextId?: string | null;
  fileName?: string | null;
  mimeType?: string | null;
  /** Nach Schliessen zurueck (nur /dashboard…, kein Open-Redirect). */
  returnTo?: string | null;
};

export type OfficeNewKind = "word" | "sheet" | "slides" | "markdown";

export function buildOfficeOpenHref(input: OfficeOpenSpec): string {
  const params = new URLSearchParams();
  params.set("src", input.source);
  if (input.contentUrl && isAllowedOfficeContentUrl(input.contentUrl)) {
    params.set("u", input.contentUrl);
  }
  if (input.id) params.set("id", input.id);
  if (input.contextId) params.set("ctx", input.contextId);
  if (input.fileName) params.set("n", input.fileName);
  if (input.mimeType) params.set("m", input.mimeType);
  const returnTo = sanitizeOfficeReturnTo(input.returnTo);
  if (returnTo) params.set("from", returnTo);
  return `${Routes.office.root}?${params.toString()}`;
}

/** Client-sicheres Ziel nach Office-Schliessen: nur interne Dashboard-Pfade. */
export function sanitizeOfficeReturnTo(path: string | undefined | null): string | null {
  const raw = String(path ?? "").trim();
  if (!raw.startsWith("/") || raw.startsWith("//")) return null;
  try {
    const url = new URL(raw, "http://local");
    if (!url.pathname.startsWith("/dashboard")) return null;
    return `${url.pathname}${url.search}`;
  } catch {
    return null;
  }
}

export function buildOfficeNewHref(kind: OfficeNewKind, fileName?: string | null): string {
  const params = new URLSearchParams();
  params.set("new", kind);
  if (fileName?.trim()) params.set("n", fileName.trim());
  return `${Routes.office.root}?${params.toString()}`;
}

export function officeHrefWithFileName(href: string, fileName: string): string {
  try {
    const parsed = new URL(href, "https://easyerp.local");
    parsed.searchParams.set("n", fileName);
    return `${parsed.pathname}?${parsed.searchParams.toString()}`;
  } catch {
    return href;
  }
}

export function parseOfficeSearchParams(searchParams: {
  get: (name: string) => string | null;
}): { spec: OfficeOpenSpec | null; create: OfficeNewKind | null; createFileName: string | null } {
  const createRaw = searchParams.get("new");
  const create =
    createRaw === "word" ||
    createRaw === "sheet" ||
    createRaw === "slides" ||
    createRaw === "markdown"
      ? createRaw
      : null;

  const sourceRaw = searchParams.get("src");
  const source: OfficeSourceKind | null =
    sourceRaw === "url" ||
    sourceRaw === "mail" ||
    sourceRaw === "notes" ||
    sourceRaw === "invoice" ||
    sourceRaw === "qualification" ||
    sourceRaw === "hr" ||
    sourceRaw === "support" ||
    sourceRaw === "document"
      ? sourceRaw
      : null;

  const createFileName = searchParams.get("n")?.trim() || null;
  if (!source) return { spec: null, create, createFileName: create ? createFileName : null };

  const rawContent = searchParams.get("u");
  return {
    spec: {
      source,
      contentUrl: rawContent && isAllowedOfficeContentUrl(rawContent) ? rawContent : null,
      id: searchParams.get("id"),
      contextId: searchParams.get("ctx"),
      fileName: searchParams.get("n"),
      mimeType: searchParams.get("m"),
    },
    create,
    createFileName,
  };
}

export function resolveOfficeContentUrl(spec: OfficeOpenSpec): string | null {
  if (spec.source === "mail" && spec.id) {
    return `/api/mail/attachments/${spec.id}?inline=1`;
  }
  if (spec.source === "notes" && spec.id) {
    return `/api/notes/attachments/${spec.id}`;
  }
  if (spec.source === "invoice" && spec.id) {
    return `${Routes.finance.invoice(spec.id)}/export.pdf`;
  }
  if (spec.source === "qualification" && spec.id) {
    return `/dashboard/hr/hr-plus-qualifications/download?id=${encodeURIComponent(spec.id)}`;
  }
  if (spec.source === "hr" && spec.id && spec.contextId) {
    return `${Routes.hr.employee(spec.contextId)}/file?documentId=${encodeURIComponent(spec.id)}`;
  }
  if (spec.source === "support" && spec.id) {
    return `/api/support/tickets/attachments/${spec.id}/download`;
  }
  if (spec.source === "document" && spec.id) {
    return `/api/documents/attachments/${spec.id}/file`;
  }
  if (spec.contentUrl && isAllowedOfficeContentUrl(spec.contentUrl)) {
    return spec.contentUrl;
  }
  return null;
}

export const OFFICE_RECENT_STORAGE_KEY = "easyerp.office.recent";
export const OFFICE_RECENT_LIMIT = 12;

export type OfficeRecentEntry = {
  href: string;
  fileName: string;
  mimeType: string | null;
  openedAt: string;
};

/** Leere oder unbenannte Neue-Dateien nicht in „Zuletzt geöffnet“ zeigen. */
export function isMeaningfulOfficeRecentName(fileName: string): boolean {
  const name = fileName.trim();
  if (!name) return false;
  const stem = name.replace(/\.[^.]+$/, "").trim().toLowerCase();
  if (!stem) return false;
  return !["untitled", "unbenannt", "document", "dokument", "new"].includes(stem);
}

export function rememberOfficeRecent(
  entry: Omit<OfficeRecentEntry, "openedAt">,
  replacesHref?: string | null,
): void {
  if (typeof window === "undefined") return;
  if (!isMeaningfulOfficeRecentName(entry.fileName)) return;
  try {
    const raw = window.sessionStorage.getItem(OFFICE_RECENT_STORAGE_KEY);
    const prev = raw ? (JSON.parse(raw) as OfficeRecentEntry[]) : [];
    const href = stripDisallowedOfficeQuery(entry.href);
    const drop = new Set([href, replacesHref ? stripDisallowedOfficeQuery(replacesHref) : ""]);
    drop.delete("");
    const next: OfficeRecentEntry[] = [
      { ...entry, href, openedAt: new Date().toISOString() },
      ...prev.filter((item) => !drop.has(item.href)),
    ].slice(0, OFFICE_RECENT_LIMIT);
    window.sessionStorage.setItem(OFFICE_RECENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // sessionStorage voll oder blockiert — Recent ist nur Komfort.
  }
}

export function readOfficeRecent(): OfficeRecentEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.sessionStorage.getItem(OFFICE_RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as OfficeRecentEntry[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => isMeaningfulOfficeRecentName(item.fileName ?? ""));
  } catch {
    return [];
  }
}
