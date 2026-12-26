export const BRANDING_BUCKET = "company-branding";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isBrandingUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export function isAllowedBrandingLogoObject(input: {
  bucket: string;
  storagePath: string;
  tenantId: string;
  fileId: string;
  logoFileId: string | null;
}): boolean {
  return (
    input.bucket === BRANDING_BUCKET &&
    isBrandingUuid(input.tenantId) &&
    isBrandingUuid(input.fileId) &&
    input.fileId === input.logoFileId &&
    input.storagePath.startsWith(`${input.tenantId}/logo/`)
  );
}

export function isAllowedBrandingMediaObject(input: {
  bucket: string;
  storagePath: string;
  tenantId: string;
  fileId: string;
}): boolean {
  return (
    input.bucket === BRANDING_BUCKET &&
    isBrandingUuid(input.tenantId) &&
    isBrandingUuid(input.fileId) &&
    input.storagePath.startsWith(`${input.tenantId}/embeds/`)
  );
}

export function brandingLogoPublicPath(tenantId: string): string {
  return `/api/branding/logo/${tenantId}`;
}

export function brandingMediaPublicPath(fileId: string): string {
  return `/api/branding/media/${fileId}`;
}

export function brandingPublicUrl(origin: string, path: string): string {
  const base = origin.replace(/\/+$/u, "");
  if (!base) return "";
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export function resolveBrandingContentType(mime: string | null | undefined, allowSvg: boolean): string {
  if (mime === "image/png" || mime === "image/jpeg") return mime;
  if (allowSvg && mime === "image/svg+xml") return mime;
  return "application/octet-stream";
}
