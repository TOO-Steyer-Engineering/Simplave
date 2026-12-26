/**
 * Erlaubte Same-Origin-Pfade, die Office mit Session-Cookies fetchen darf.
 * Keine externen Signed URLs, kein protocol-relative `//`.
 */

export const OFFICE_MAX_BYTES = 25 * 1024 * 1024;

const ALLOWED_PREFIXES = [
  "/api/mail/attachments/",
  "/api/notes/attachments/",
  "/api/support/tickets/attachments/",
  "/api/documents/attachments/",
  "/api/files/download",
  "/api/files/cases/download",
  "/dashboard/hr/hr-core-employees/",
  "/dashboard/hr/hr-plus-qualifications/download",
  "/dashboard/finance/invoices/",
] as const;

function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function isAllowedOfficeContentUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return false;
  if (trimmed.includes("\\") || trimmed.includes("://")) return false;

  const decoded = decodeOnce(trimmed);
  if (decoded.startsWith("//") || decoded.includes("://") || decoded.includes("\\")) return false;

  const pathOnly = trimmed.split("?")[0] ?? trimmed;
  const decodedPath = decodeOnce(pathOnly);

  return ALLOWED_PREFIXES.some(
    (prefix) => pathOnly.startsWith(prefix) || decodedPath.startsWith(prefix),
  );
}

export function isSafeExternalOfficeFetchUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function stripDisallowedOfficeQuery(href: string): string {
  try {
    const parsed = new URL(href, "https://easyerp.local");
    const content = parsed.searchParams.get("u");
    if (content && !isAllowedOfficeContentUrl(content)) {
      parsed.searchParams.delete("u");
    }
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return href;
  }
}
