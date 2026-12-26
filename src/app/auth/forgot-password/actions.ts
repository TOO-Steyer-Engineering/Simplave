"use server";

import { headers } from "next/headers";

import { handlePasswordResetRequest } from "@/lib/auth/password-reset-request.server";
import { passwordResetMailLang } from "@/lib/auth/password-reset-request";
import { getServerTranslator } from "@/i18n/server";

export type ForgotPasswordState = { sent: true; email: string } | { error: "missing_email" } | null;

/** Antwortet immer gleich, ob es ein Konto gibt oder nicht. */
export async function requestPasswordResetAction(
  _prev: ForgotPasswordState,
  formData: FormData,
): Promise<ForgotPasswordState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { error: "missing_email" };

  const h = await headers();
  const ip = (h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim() || null;
  const { locale } = await getServerTranslator();

  try {
    await handlePasswordResetRequest({
      email,
      ip,
      userAgent: h.get("user-agent"),
      lang: passwordResetMailLang(locale),
    });
  } catch (error) {
    // Auch bei internen Fehlern dieselbe Antwort; Details nur im Serverlog.
    console.error("[PasswordReset] Anfrage fehlgeschlagen:", error);
  }
  return { sent: true, email };
}
