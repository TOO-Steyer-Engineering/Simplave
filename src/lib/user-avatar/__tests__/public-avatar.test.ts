import { describe, expect, it } from "vitest";
import {
  isAllowedUserAvatarObject,
  parseUserAvatarStoragePath,
  toRelativePublicUrl,
  userAvatarPublicPath,
} from "@/lib/user-avatar/public-avatar";

const USER = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";

describe("toRelativePublicUrl", () => {
  it("kuerzt absolute Storage-URLs auf den Pfad", () => {
    expect(
      toRelativePublicUrl(
        "https://app.example.test/storage/v1/object/public/user-avatars/u1/avatar.png",
      ),
    ).toBe("/storage/v1/object/public/user-avatars/u1/avatar.png");
  });
});

describe("userAvatarPublicPath", () => {
  it("baut den oeffentlichen Signatur-Pfad", () => {
    expect(userAvatarPublicPath(USER)).toBe(`/api/users/avatar/${USER}`);
  });
});

describe("parseUserAvatarStoragePath", () => {
  it("nimmt den Storage-Pfad aus der oeffentlichen URL", () => {
    expect(
      parseUserAvatarStoragePath(
        `/storage/v1/object/public/user-avatars/${USER}/avatar.jpg`,
        USER,
      ),
    ).toBe(`${USER}/avatar.jpg`);
  });

  it("nimmt einen bereits relativen Storage-Pfad", () => {
    expect(parseUserAvatarStoragePath(`${USER}/avatar.png`, USER)).toBe(`${USER}/avatar.png`);
  });

  it("nimmt den Pfad aus einer absoluten URL", () => {
    expect(
      parseUserAvatarStoragePath(
        `https://app.example.test/storage/v1/object/public/user-avatars/${USER}/avatar.webp`,
        USER,
      ),
    ).toBe(`${USER}/avatar.webp`);
  });

  it("lehnt Pfade anderer Benutzer und andere Dateien ab", () => {
    const other = "11111111-1111-4111-8111-111111111111";
    expect(parseUserAvatarStoragePath(`${other}/avatar.jpg`, USER)).toBeNull();
    expect(parseUserAvatarStoragePath(`${USER}/evil.svg`, USER)).toBeNull();
    expect(parseUserAvatarStoragePath(`${USER}/../avatar.jpg`, USER)).toBeNull();
    expect(parseUserAvatarStoragePath("", USER)).toBeNull();
  });
});

describe("isAllowedUserAvatarObject", () => {
  it("erlaubt nur den Avatar im user-avatars-Bucket", () => {
    expect(
      isAllowedUserAvatarObject({
        bucket: "user-avatars",
        storagePath: `${USER}/avatar.jpg`,
        userId: USER,
      }),
    ).toBe(true);
    expect(
      isAllowedUserAvatarObject({
        bucket: "company-branding",
        storagePath: `${USER}/avatar.jpg`,
        userId: USER,
      }),
    ).toBe(false);
  });
});
