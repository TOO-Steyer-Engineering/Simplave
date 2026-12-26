"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { initSessionActivity } from "@/lib/auth/session-activity.server";
import { DEV_MFA_CODE, isDevMfaUserEmail } from "@/lib/auth/dev-mfa";
import { Routes } from "@/lib/routes";

export type VerifyMfaActionState = {
  error?: "invalid_code";
} | null;

/**
 * Schliesst den Login-2FA-Schritt ab: erhoeht eine AAL1-Session per TOTP-Code
 * auf AAL2. Wird nur erreicht, wenn der User einen verifizierten Faktor besitzt.
 */
export async function verifyLoginMfaAction(
  _prevState: VerifyMfaActionState,
  formData: FormData,
): Promise<VerifyMfaActionState> {
  const code = String(formData.get("code") ?? "").trim();
  if (!/^\d{6}$/u.test(code)) {
    return { error: "invalid_code" };
  }

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (isDevMfaUserEmail(user?.email)) {
    if (code === DEV_MFA_CODE) {
      await initSessionActivity();
      redirect(Routes.heute);
    }
    return { error: "invalid_code" };
  }

  const { data: factors, error: listErr } = await supabase.auth.mfa.listFactors();
  if (listErr) return { error: "invalid_code" };

  const factor = (factors?.totp ?? []).find((f) => f.status === "verified");
  if (!factor) {
    return { error: "invalid_code" };
  }

  const { data: challenge, error: challengeErr } = await supabase.auth.mfa.challenge({
    factorId: factor.id,
  });
  if (challengeErr || !challenge) {
    return { error: "invalid_code" };
  }

  const { error: verifyErr } = await supabase.auth.mfa.verify({
    factorId: factor.id,
    challengeId: challenge.id,
    code,
  });
  if (verifyErr) {
    return { error: "invalid_code" };
  }

  await initSessionActivity();
  redirect(Routes.heute);
}
