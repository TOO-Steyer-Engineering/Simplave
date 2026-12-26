import { describe, expect, it } from "vitest";

import { passwordResetMail, passwordResetMailLang } from "../password-reset-request";

describe("passwordResetMailLang", () => {
  it("schreibt Deutsch für alle deutschen Locales, sonst Englisch", () => {
    expect(passwordResetMailLang("de-AT")).toBe("de");
    expect(passwordResetMailLang("de")).toBe("de");
    expect(passwordResetMailLang("en-GB")).toBe("en");
    expect(passwordResetMailLang("fr")).toBe("en");
    expect(passwordResetMailLang(null)).toBe("en");
  });
});

describe("passwordResetMail", () => {
  it("enthält den Link und den Hinweis zur Gültigkeit", () => {
    const link = "https://erp.firma.de/auth/reset-password?token_hash=abc&type=recovery";
    const de = passwordResetMail("de", link);
    expect(de.subject).toContain("Neues Passwort");
    expect(de.text).toContain(link);
    expect(de.text).toContain("60 Minuten");
    expect(passwordResetMail("en", link).text).toContain(link);
  });
});
