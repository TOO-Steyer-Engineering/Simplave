import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BRANDING_BUCKET,
  brandingLogoPublicPath,
  brandingMediaPublicPath,
  brandingPublicUrl,
  isAllowedBrandingLogoObject,
  isAllowedBrandingMediaObject,
  resolveBrandingContentType,
} from "@/lib/company/branding-public-media";
import { resolvePublicAppUrlFromEnv } from "@/lib/server/public-app-url";

const TENANT = "11111111-1111-4111-8111-111111111111";
const FILE = "22222222-2222-4222-8222-222222222222";

describe("isAllowedBrandingLogoObject", () => {
  it("erlaubt logo-Pfad mit passender file id", () => {
    expect(
      isAllowedBrandingLogoObject({
        bucket: BRANDING_BUCKET,
        storagePath: `${TENANT}/logo/${FILE}.png`,
        tenantId: TENANT,
        fileId: FILE,
        logoFileId: FILE,
      }),
    ).toBe(true);
  });

  it("lehnt anderen Pfad, Bucket oder abweichende file id ab", () => {
    expect(
      isAllowedBrandingLogoObject({
        bucket: BRANDING_BUCKET,
        storagePath: `${TENANT}/embeds/${FILE}.png`,
        tenantId: TENANT,
        fileId: FILE,
        logoFileId: FILE,
      }),
    ).toBe(false);
    expect(
      isAllowedBrandingLogoObject({
        bucket: "other",
        storagePath: `${TENANT}/logo/${FILE}.png`,
        tenantId: TENANT,
        fileId: FILE,
        logoFileId: FILE,
      }),
    ).toBe(false);
    expect(
      isAllowedBrandingLogoObject({
        bucket: BRANDING_BUCKET,
        storagePath: `${TENANT}/logo/${FILE}.png`,
        tenantId: TENANT,
        fileId: FILE,
        logoFileId: "33333333-3333-4333-8333-333333333333",
      }),
    ).toBe(false);
    expect(
      isAllowedBrandingLogoObject({
        bucket: BRANDING_BUCKET,
        storagePath: `${TENANT}/logo/${FILE}.png`,
        tenantId: "not-a-uuid",
        fileId: FILE,
        logoFileId: FILE,
      }),
    ).toBe(false);
  });
});

describe("isAllowedBrandingMediaObject", () => {
  it("erlaubt embeds-Pfad", () => {
    expect(
      isAllowedBrandingMediaObject({
        bucket: BRANDING_BUCKET,
        storagePath: `${TENANT}/embeds/${FILE}.png`,
        tenantId: TENANT,
        fileId: FILE,
      }),
    ).toBe(true);
  });

  it("lehnt logo-Pfad und fremden Bucket ab", () => {
    expect(
      isAllowedBrandingMediaObject({
        bucket: BRANDING_BUCKET,
        storagePath: `${TENANT}/logo/${FILE}.png`,
        tenantId: TENANT,
        fileId: FILE,
      }),
    ).toBe(false);
    expect(
      isAllowedBrandingMediaObject({
        bucket: "mail-attachments",
        storagePath: `${TENANT}/embeds/${FILE}.png`,
        tenantId: TENANT,
        fileId: FILE,
      }),
    ).toBe(false);
  });
});

describe("branding public paths", () => {
  it("baut relative Pfade und absolute URLs", () => {
    expect(brandingLogoPublicPath(TENANT)).toBe(`/api/branding/logo/${TENANT}`);
    expect(brandingMediaPublicPath(FILE)).toBe(`/api/branding/media/${FILE}`);
    expect(brandingPublicUrl("https://app.example.test/", brandingLogoPublicPath(TENANT))).toBe(
      `https://app.example.test/api/branding/logo/${TENANT}`,
    );
    expect(brandingPublicUrl("", brandingLogoPublicPath(TENANT))).toBe("");
  });
});

describe("resolveBrandingContentType", () => {
  it("laesst png/jpeg durch und klemmt Unbekanntes", () => {
    expect(resolveBrandingContentType("image/png", false)).toBe("image/png");
    expect(resolveBrandingContentType("image/jpeg", false)).toBe("image/jpeg");
    expect(resolveBrandingContentType("image/svg+xml", false)).toBe("application/octet-stream");
    expect(resolveBrandingContentType("image/svg+xml", true)).toBe("image/svg+xml");
    expect(resolveBrandingContentType("text/html", true)).toBe("application/octet-stream");
  });
});

describe("resolvePublicAppUrlFromEnv", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("nimmt EASYERP_PUBLIC_APP_URL ohne trailing slash", () => {
    vi.stubEnv("EASYERP_PUBLIC_APP_URL", "https://app.example.test/");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("EASYERP_APP_URL", "");
    expect(resolvePublicAppUrlFromEnv()).toBe("https://app.example.test");
  });

  it("liefert leer wenn keine Env gesetzt ist", () => {
    vi.stubEnv("EASYERP_PUBLIC_APP_URL", "");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("EASYERP_APP_URL", "");
    expect(resolvePublicAppUrlFromEnv()).toBe("");
  });
});
