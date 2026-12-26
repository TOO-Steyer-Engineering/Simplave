import { describe, expect, it } from "vitest";
import {
  buildAvatarImgTag,
  buildLogoImgTag,
  buildMediaImgTag,
  replaceLetterheadLogoPlaceholder,
  stripEmptyImgs,
} from "@/lib/company/branding-html-image";

describe("buildLogoImgTag", () => {
  it("setzt den Signatur-Platzhalter in src", () => {
    const html = buildLogoImgTag("brand.logoUrl");
    expect(html).toContain('src="{{brand.logoUrl}}"');
    expect(html).toContain("<img");
    expect(html).toContain('alt="Logo"');
    expect(html).toContain('width="160"');
  });

  it("setzt den Briefpapier-Platzhalter in src", () => {
    const html = buildLogoImgTag("company.branding.logoUrl");
    expect(html).toContain('src="{{company.branding.logoUrl}}"');
  });
});

describe("buildAvatarImgTag", () => {
  it("setzt den Avatar-Platzhalter als quadratisches img", () => {
    const html = buildAvatarImgTag();
    expect(html).toContain('src="{{user.avatarUrl}}"');
    expect(html).toContain("<img");
    expect(html).toContain('width="72"');
    expect(html).toContain('height="72"');
  });
});

describe("buildMediaImgTag", () => {
  it("setzt die feste Media-URL, keinen Platzhalter", () => {
    const src = "https://app.example.test/api/branding/media/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
    const html = buildMediaImgTag(src);
    expect(html).toContain(`src="${src}"`);
    expect(html).not.toContain("{{");
    expect(html).toContain('alt=""');
  });
});

describe("replaceLetterheadLogoPlaceholder", () => {
  it("ersetzt den Briefpapier-Platzhalter und entfernt leere imgs", () => {
    expect(
      replaceLetterheadLogoPlaceholder(
        '<img src="{{company.branding.logoUrl}}" alt="Logo">',
        "/api/branding/logo/t",
      ),
    ).toContain('src="/api/branding/logo/t"');
    expect(
      replaceLetterheadLogoPlaceholder('<img src="{{company.branding.logoUrl}}" alt="Logo">', ""),
    ).not.toContain("<img");
  });
});

describe("stripEmptyImgs", () => {
  it("entfernt img mit leerem src", () => {
    expect(stripEmptyImgs('<p>x</p><img src="" alt="Logo" width="160"><p>y</p>')).toBe(
      "<p>x</p><p>y</p>",
    );
  });

  it("behaelt img mit gesetztem src", () => {
    const html = '<img src="https://app.example.test/api/branding/logo/t" alt="Logo">';
    expect(stripEmptyImgs(html)).toBe(html);
  });
});
