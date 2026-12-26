const LOGO_PLACEHOLDERS = ["brand.logoUrl", "company.branding.logoUrl"] as const;
export type LogoImgPlaceholder = (typeof LOGO_PLACEHOLDERS)[number];

const IMG_STYLE = "max-width:160px;height:auto;border:0";
const AVATAR_STYLE = "width:72px;height:72px;object-fit:cover;border:0;border-radius:8px";

export function buildLogoImgTag(placeholder: LogoImgPlaceholder): string {
  return `<img src="{{${placeholder}}}" alt="Logo" width="160" style="${IMG_STYLE}" />`;
}

export function buildAvatarImgTag(): string {
  return `<img src="{{user.avatarUrl}}" alt="" width="72" height="72" style="${AVATAR_STYLE}" />`;
}

export function buildMediaImgTag(src: string): string {
  return `<img src="${src}" alt="" width="160" style="${IMG_STYLE}" />`;
}

export function replaceLetterheadLogoPlaceholder(html: string, logoUrl: string): string {
  return stripEmptyImgs(html.replaceAll("{{company.branding.logoUrl}}", logoUrl));
}

/** Entfernt `<img>` ohne nutzbares src — z. B. nach leerem Logo-Platzhalter. */
export function stripEmptyImgs(html: string): string {
  if (!html) return "";
  return html.replace(/<img\b[^>]*>/gi, (tag) => {
    const match = tag.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const value = (match?.[1] ?? match?.[2] ?? match?.[3] ?? "").trim();
    return value ? tag : "";
  });
}
