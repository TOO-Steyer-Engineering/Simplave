export const ATLAS_SIGNATURE_FOOTER_IDS = ["legal", "confidentiality", "both"] as const;

export type AtlasSignatureFooterId = (typeof ATLAS_SIGNATURE_FOOTER_IDS)[number];

export type AtlasSignatureFooter = {
  id: AtlasSignatureFooterId;
  labelKey: string;
  /** Kurzlabel von Atlas; sonst i18n über labelKey. */
  label?: string;
  templateHtml: string;
};

export type AtlasSignatureFooterCopy = {
  legalTitle: string;
  confidentialityTitle: string;
  confidentialityBody: string;
  legalLead: string;
  legalCountry: string;
  legalBin: string;
  legalClose: string;
};

export const ATLAS_SIGNATURE_FOOTER_CLASS = "erp-signature-footer";

const FOOTER_RE =
  /<(table|div)\b[^>]*class="[^"]*\berp-signature-footer\b[^"]*"[^>]*>[\s\S]*?<\/\1>\s*/gi;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function resolveSignatureCountryName(code: string, locale: string): string {
  const raw = code.trim();
  if (!raw) return "";
  if (/^[A-Za-z]{2}$/.test(raw)) {
    try {
      return new Intl.DisplayNames([locale], { type: "region" }).of(raw.toUpperCase()) ?? raw;
    } catch {
      return raw;
    }
  }
  return raw;
}

export function composeLegalBody(
  copy: Pick<AtlasSignatureFooterCopy, "legalLead" | "legalCountry" | "legalBin" | "legalClose">,
): string {
  const mid = [copy.legalCountry.trim(), copy.legalBin.trim()].filter(Boolean).join(" ");
  const head = [copy.legalLead.trim(), mid].filter(Boolean).join(", ");
  return [head, copy.legalClose.trim()].filter(Boolean).join(". ");
}

function paragraph(title: string, body: string): string {
  const text = body.trim();
  if (!text) return "";
  return `<p><strong style="color:#4b5563;">${escapeHtml(title)}</strong><br>${escapeHtml(text)}</p>`;
}

function wrapFooter(inner: string): string {
  return [
    `<table class="${ATLAS_SIGNATURE_FOOTER_CLASS}" cellpadding="0" cellspacing="0" border="0" width="100%">`,
    "<tr>",
    '<td style="border-top:1px solid #e5e7eb;padding-top:10px;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.45;color:#6b7280;">',
    inner,
    "</td></tr></table>",
  ].join("");
}

/** Atlas-HTML bekommt den Footer-Marker, damit Wechsel den Block ersetzen. */
export function ensureAtlasSignatureFooterMarkup(html: string): string {
  const trimmed = html.trim();
  if (!trimmed) return "";
  if (new RegExp(`\\b${ATLAS_SIGNATURE_FOOTER_CLASS}\\b`).test(trimmed)) return trimmed;
  return wrapFooter(trimmed);
}

export function buildAtlasSignatureFooters(
  copy: AtlasSignatureFooterCopy,
): AtlasSignatureFooter[] {
  const legal = paragraph(copy.legalTitle, composeLegalBody(copy));
  const confidentiality = paragraph(copy.confidentialityTitle, copy.confidentialityBody);
  const html: Record<AtlasSignatureFooterId, string> = {
    legal: wrapFooter(legal),
    confidentiality: wrapFooter(confidentiality),
    both: wrapFooter(`${legal}${confidentiality}`),
  };
  return ATLAS_SIGNATURE_FOOTER_IDS.map((id) => ({
    id,
    labelKey: `settings.mailSignature.atlasFooters.${id}`,
    templateHtml: html[id],
  }));
}

export function applyAtlasSignatureFooter(templateHtml: string, footerHtml: string): string {
  const stripped = templateHtml.replace(FOOTER_RE, "").trimEnd();
  const next = footerHtml.trim();
  if (!next) return stripped;
  if (!stripped) return next;
  return `${stripped}${next}`;
}

export function signatureLegalName(placeholders: Record<string, string>): {
  name: string;
  legalName: string;
  countryCode: string;
  businessId: string;
} {
  const name = placeholders["company.name"]?.trim() ?? "";
  const legalForm = placeholders["company.legalForm"]?.trim() ?? "";
  return {
    name,
    legalName: [legalForm, name].filter(Boolean).join(" ") || name,
    countryCode: placeholders["company.country"]?.trim() ?? "",
    businessId: placeholders["company.businessId"]?.trim() ?? "",
  };
}
