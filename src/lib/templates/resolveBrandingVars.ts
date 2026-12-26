/**
 * Resolves branding/template variable keys to values.
 * Supported keys only; unknown keys return empty string.
 */

export type BrandingRow = {
  display_name: string | null;
  primary_color: string;
  secondary_color: string | null;
  accent_color: string | null;
  use_letterhead_pdf: boolean;
};

export type TemplateMeta = {
  name: string;
};

const SUPPORTED_KEYS = new Set([
  "company.branding.display_name",
  "company.branding.primary_color",
  "company.branding.secondary_color",
  "company.branding.accent_color",
  "company.branding.use_letterhead_pdf",
  "template.name",
]);

export function resolveBrandingVar(
  key: string,
  brandingRow: BrandingRow | null,
  templateMeta: TemplateMeta
): string {
  if (!SUPPORTED_KEYS.has(key)) return "";

  switch (key) {
    case "company.branding.display_name":
      return brandingRow?.display_name ?? "";
    case "company.branding.primary_color":
      return brandingRow?.primary_color ?? "#111827";
    case "company.branding.secondary_color":
      return brandingRow?.secondary_color ?? "";
    case "company.branding.accent_color":
      return brandingRow?.accent_color ?? "";
    case "company.branding.use_letterhead_pdf":
      return brandingRow?.use_letterhead_pdf ? "true" : "false";
    case "template.name":
      return templateMeta?.name ?? "";
    default:
      return "";
  }
}
