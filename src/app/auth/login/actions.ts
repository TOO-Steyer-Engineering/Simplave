"use server";

import { redirect } from "next/navigation";
import {
  createClient,
  createServiceRoleClient,
} from "@/lib/database/server";
import {
  getDatabaseRuntimeSettings,
  requiresDatabaseSetup,
} from "@/lib/database/runtime.server";
import { initSessionActivity } from "@/lib/auth/session-activity.server";
import { isDevMfaUserEmail } from "@/lib/auth/dev-mfa";
import { sanitizeAppReturnPath } from "@/lib/server/public-app-url";
import { Routes } from "@/lib/routes";
import {
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
  type AuthenticationResponseJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from "@simplewebauthn/server";
import {
  consumePasskeyChallenge,
  findPasskeyByCredentialId,
  markPasskeyUsed,
  resolveRequestRelyingParty,
  storePasskeyChallenge,
} from "@/lib/auth/passkeys.server";

export type LoginActionState = {
  error?: string;
  requiresMfa?: boolean;
  /** Bereits mit Passwort/Passkey angemeldet; im 2FA-Schritt angezeigt. */
  email?: string;
} | null;

export async function loginAction(
  _prevState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const emailRaw = String(formData.get("email") ?? "").trim();
  const email = emailRaw.toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "missing_fields" };
  }

  const settings = await getDatabaseRuntimeSettings();
  if (requiresDatabaseSetup(settings)) {
    redirect("/configure/database");
  }

  const supabase = await createClient();
  const { error: signInErr } = await supabase.auth.signInWithPassword({ email, password });
  if (signInErr) {
    // GoTrue liefert hier englischen Text; bekannte Fälle als Code an die UI geben.
    if (signInErr.code === "invalid_credentials" || /invalid login credentials/i.test(signInErr.message)) {
      return { error: "invalid_credentials" };
    }
    return { error: signInErr.message };
  }

  return completeSignIn(supabase, settings, String(formData.get("next") ?? ""));
}

/** Gemeinsame Prüfungen nach erfolgreicher Anmeldung (Passwort oder Passkey). */
async function completeSignIn(
  supabase: Awaited<ReturnType<typeof createClient>>,
  settings: Awaited<ReturnType<typeof getDatabaseRuntimeSettings>>,
  next: string,
): Promise<LoginActionState> {
  const {
    data: { user: signedInUser },
  } = await supabase.auth.getUser();

  if (settings.serviceConfigured && signedInUser?.id) {
    const service = await createServiceRoleClient();
    const { data: empRows, error: empErr } = await service
      .from("hr_core_employees")
      .select("id")
      .eq("user_id", signedInUser.id)
      .limit(1);

    if (empErr) {
      return { error: empErr.message };
    }
    if (!empRows || empRows.length === 0) {
      await supabase.auth.signOut();
      return { error: "unknown_user" };
    }

    // Gesperrte oder gelöschte Konten (Profil inaktiv) kommen nicht mehr hinein,
    // auch wenn das Auth-Konto noch existiert oder der Login per Passkey kommt.
    const { data: profile } = await service
      .from("profiles")
      .select("is_active")
      .eq("id", signedInUser.id)
      .maybeSingle();
    if (profile?.is_active === false) {
      await supabase.auth.signOut();
      return { error: "account_inactive" };
    }
  }

  if (isDevMfaUserEmail(signedInUser?.email)) {
    return { requiresMfa: true, email: signedInUser?.email ?? undefined };
  }

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel === "aal1" && aal?.nextLevel === "aal2") {
    return { requiresMfa: true, email: signedInUser?.email ?? undefined };
  }

  await initSessionActivity();
  const nextPath = sanitizeAppReturnPath(next);
  redirect(nextPath ?? Routes.heute);
}

export async function startPasskeyLoginAction(): Promise<{
  options?: PublicKeyCredentialRequestOptionsJSON;
  challengeId?: string;
  error?: string;
}> {
  const settings = await getDatabaseRuntimeSettings();
  if (requiresDatabaseSetup(settings)) return { error: "setup_required" };
  const rp = await resolveRequestRelyingParty();
  if (!rp) return { error: "passkey_unsupported_host" };

  // Ohne allowCredentials bietet der Browser alle Passkeys dieser Domain an (Schlüsselbund).
  const options = await generateAuthenticationOptions({ rpID: rp.rpID, userVerification: "required" });
  const challengeId = await storePasskeyChallenge({ challenge: options.challenge, purpose: "authentication" });
  return { options, challengeId };
}

export async function finishPasskeyLoginAction(
  challengeId: string,
  response: AuthenticationResponseJSON,
  next: string | null,
): Promise<LoginActionState> {
  const settings = await getDatabaseRuntimeSettings();
  if (requiresDatabaseSetup(settings)) redirect("/configure/database");
  const rp = await resolveRequestRelyingParty();
  if (!rp) return { error: "passkey_unsupported_host" };

  const expectedChallenge = await consumePasskeyChallenge({ id: challengeId, purpose: "authentication" });
  if (!expectedChallenge) return { error: "passkey_failed" };

  const passkey = await findPasskeyByCredentialId(response.id);
  if (!passkey) return { error: "passkey_unknown" };

  let newCounter: number;
  try {
    const { verified, authenticationInfo } = await verifyAuthenticationResponse({
      response,
      expectedChallenge,
      expectedOrigin: rp.origin,
      expectedRPID: rp.rpID,
      credential: {
        id: passkey.credential_id,
        publicKey: passkey.public_key,
        counter: passkey.counter,
        transports: passkey.transports,
      },
      requireUserVerification: true,
    });
    if (!verified) return { error: "passkey_failed" };
    newCounter = authenticationInfo.newCounter;
  } catch {
    return { error: "passkey_failed" };
  }
  await markPasskeyUsed(passkey.id, newCounter);

  // GoTrue kennt keine Passkeys: Sitzung über ein serverseitig eingelöstes Magic-Link-Token.
  const service = await createServiceRoleClient();
  const { data: userData } = await service.auth.admin.getUserById(passkey.user_id);
  const email = userData?.user?.email;
  if (!email) return { error: "passkey_unknown" };
  const { data: linkData, error: linkErr } = await service.auth.admin.generateLink({
    type: "magiclink",
    email,
  });
  const tokenHash = linkData?.properties?.hashed_token;
  if (linkErr || !tokenHash) return { error: "passkey_failed" };

  const supabase = await createClient();
  const { error: otpErr } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "magiclink" });
  if (otpErr) return { error: "passkey_failed" };

  return completeSignIn(supabase, settings, next ?? "");
}
