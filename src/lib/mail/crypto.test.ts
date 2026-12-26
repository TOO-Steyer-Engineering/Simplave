import { describe, expect, it } from "vitest";

import {
  decryptMailSecret,
  encryptMailSecret,
  generateMailCredentialsKey,
  MailCryptoError,
} from "./crypto";

describe("mail crypto", () => {
  const key = generateMailCredentialsKey();

  it("roundtrips plaintext", () => {
    const secret = "imap-passwort-äöü-🔐";
    const ciphertext = encryptMailSecret(secret, key);
    expect(ciphertext.startsWith("v1:")).toBe(true);
    expect(decryptMailSecret(ciphertext, key)).toBe(secret);
  });

  it("produces unique ciphertexts per call (random IV)", () => {
    const a = encryptMailSecret("same", key);
    const b = encryptMailSecret("same", key);
    expect(a).not.toBe(b);
  });

  it("rejects wrong key", () => {
    const other = generateMailCredentialsKey();
    const ciphertext = encryptMailSecret("secret", key);
    expect(() => decryptMailSecret(ciphertext, other)).toThrow(MailCryptoError);
  });

  it("rejects tampered ciphertext", () => {
    const ciphertext = encryptMailSecret("secret", key);
    const parts = ciphertext.split(":");
    const data = Buffer.from(parts[3], "base64");
    data[0] = data[0] ^ 0xff;
    parts[3] = data.toString("base64");
    expect(() => decryptMailSecret(parts.join(":"), key)).toThrow(MailCryptoError);
  });

  it("rejects malformed input and bad keys", () => {
    expect(() => decryptMailSecret("v2:a:b:c", key)).toThrow(MailCryptoError);
    expect(() => decryptMailSecret("garbage", key)).toThrow(MailCryptoError);
    expect(() => encryptMailSecret("x", "too-short")).toThrow(MailCryptoError);
    expect(() => encryptMailSecret("x", "mailcredskey12345678901234567890123456789012")).toThrow(
      MailCryptoError,
    );
  });

  it("isMailCredentialsKey accepts only 64 hex chars", async () => {
    const { isMailCredentialsKey } = await import("./crypto");
    expect(isMailCredentialsKey(key)).toBe(true);
    expect(isMailCredentialsKey("mailcredskey12345678901234567890123456789012")).toBe(false);
    expect(isMailCredentialsKey(null)).toBe(false);
  });
});
