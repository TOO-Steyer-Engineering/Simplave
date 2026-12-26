/**
 * Reine Teile von „Passwort vergessen“ (ohne Server-Abhängigkeiten, testbar).
 */

/** Höchstens so viele Anfragen je Adresse und je IP innerhalb des Zeitfensters. */
export const PASSWORD_RESET_LIMITS = { windowMs: 60 * 60 * 1000, perEmail: 3, perIp: 10 } as const;

export type PasswordResetMailLang = "de" | "en";

export function passwordResetMailLang(locale: string | null | undefined): PasswordResetMailLang {
  return String(locale ?? "").toLowerCase().startsWith("de") ? "de" : "en";
}

/** Mailtext mit dem Link; der Link gilt einmal, die Laufzeit bestimmt GoTrue (Standard 60 Minuten). */
export function passwordResetMail(lang: PasswordResetMailLang, link: string): { subject: string; text: string } {
  if (lang === "de") {
    return {
      subject: "Simplave: Neues Passwort setzen",
      text: [
        "Hallo,",
        "",
        "für dein Simplave-Konto wurde ein neues Passwort angefordert. Über diesen Link setzt du es:",
        "",
        link,
        "",
        "Der Link gilt einmal und 60 Minuten. Wenn du das nicht angefordert hast, ignoriere diese Mail; dein Passwort bleibt unverändert.",
      ].join("\n"),
    };
  }
  return {
    subject: "Simplave: Set a new password",
    text: [
      "Hello,",
      "",
      "A new password was requested for your Simplave account. Use this link to set it:",
      "",
      link,
      "",
      "The link works once and for 60 minutes. If you did not request this, ignore this email; your password stays unchanged.",
    ].join("\n"),
  };
}
