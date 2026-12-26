export const ATLAS_SIGNATURE_DESIGN_IDS = [
  "classic",
  "logo-left",
  "compact",
  "accent",
] as const;

export type AtlasSignatureDesignId = (typeof ATLAS_SIGNATURE_DESIGN_IDS)[number];

export type AtlasSignatureDesign = {
  id: AtlasSignatureDesignId;
  labelKey: string;
  /** Kurzlabel von Atlas; sonst i18n über labelKey. */
  label?: string;
  templateHtml: string;
};

const DEFAULT_ACCENT = "#2f6b4f";

function accentColor(placeholders: Record<string, string>): string {
  const raw = placeholders["brand.primaryColor"]?.trim() ?? "";
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(raw) ? raw : DEFAULT_ACCENT;
}

function designs(color: string): Record<AtlasSignatureDesignId, string> {
  return {
    classic: [
      "<p><strong>{{user.name}}</strong></p>",
      "<p>{{user.jobTitle}}</p>",
      "<p>{{user.department}}</p>",
      "<p>{{company.name}}</p>",
      "<p>{{user.email}}</p>",
      "<p>{{user.phone}}</p>",
      "<p>{{user.mobile}}</p>",
      "<p>{{company.street}}</p>",
      "<p>{{company.zip}} {{company.city}}</p>",
      '<p><img src="{{brand.logoUrl}}" alt="{{company.name}}" width="140"></p>',
      "{{personal.block}}",
    ].join(""),
    "logo-left": [
      '<table cellpadding="0" cellspacing="0" border="0">',
      "<tr>",
      '<td valign="top" width="160"><img src="{{brand.logoUrl}}" alt="{{company.name}}" width="140"></td>',
      '<td valign="top" style="padding-left:16px;font-family:Arial,sans-serif;font-size:13px;color:#222;">',
      "<p><strong>{{user.name}}</strong></p>",
      "<p>{{user.jobTitle}}</p>",
      "<p>{{company.name}}</p>",
      "<p>{{user.email}}</p>",
      "<p>{{user.phone}}</p>",
      "<p>{{user.mobile}}</p>",
      "</td></tr></table>",
      "{{personal.block}}",
    ].join(""),
    compact: [
      "<p><strong>{{user.name}}</strong> · {{user.jobTitle}} · {{company.name}}</p>",
      "<p>{{user.email}} · {{user.phone}} · {{user.mobile}}</p>",
      "<p>{{company.street}}, {{company.zip}} {{company.city}}</p>",
      "{{personal.block}}",
    ].join(""),
    accent: [
      '<table cellpadding="0" cellspacing="0" border="0">',
      "<tr>",
      `<td width="4" bgcolor="${color}" style="background-color:${color};font-size:1px;">&nbsp;</td>`,
      '<td style="padding-left:12px;font-family:Arial,sans-serif;font-size:13px;color:#222;">',
      "<p><strong>{{user.name}}</strong></p>",
      "<p>{{user.jobTitle}}</p>",
      "<p>{{company.name}}</p>",
      "<p>{{user.email}}</p>",
      "<p>{{user.phone}}</p>",
      "</td></tr></table>",
      "{{personal.block}}",
    ].join(""),
  };
}

export function buildAtlasSignatureDesigns(
  placeholders: Record<string, string> = {},
): AtlasSignatureDesign[] {
  const html = designs(accentColor(placeholders));
  return ATLAS_SIGNATURE_DESIGN_IDS.map((id) => ({
    id,
    labelKey: `settings.mailSignature.atlasDesigns.${id}`,
    templateHtml: html[id],
  }));
}
