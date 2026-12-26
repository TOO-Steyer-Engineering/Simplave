"use server";

import {
  createClient,
  createServiceRoleClient,
} from "@/lib/database/server";
import {
  getDatabaseRuntimeSettings,
  requiresDatabaseSetup,
} from "@/lib/database/runtime.server";
import {
  getInstallationStatus,
  isFirstSetupRequired,
} from "@/lib/setup/first-setup.server";
import {
  validatePasswordPolicy,
  isPasswordLeaked,
} from "@/lib/auth/password-policy";

const ALLOWED_ERROR_RETURN_PATHS = new Set(["/auth/login", "/configure/database"]);

export type FirstSetupActionResult =
  | { status: "success"; redirectTo: string }
  | { status: "error"; error: string; returnPath: string };

function resolveErrorReturnPath(raw: string): string {
  const trimmed = raw.trim();
  return ALLOWED_ERROR_RETURN_PATHS.has(trimmed) ? trimmed : "/auth/login";
}

function fail(error: string, returnPath = "/auth/login"): FirstSetupActionResult {
  return { status: "error", error, returnPath };
}

/**
 * First-Setup-Action: erstellt den ersten Admin-User UND die erste Firma in einem
 * Schritt. Wird nur akzeptiert, solange in der DB noch kein Tenant existiert
 * (Doppel-Bootstrapping wird damit ausgeschlossen).
 *
 * Gibt strukturierte Ergebnisse zurück statt redirect(), damit der Browser bei
 * Erfolg/Fehler kein irreführendes „Failed to fetch“ in der Konsole loggt.
 */
function isDatabaseConnectionError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("fetch failed") ||
    lower.includes("enotfound") ||
    lower.includes("econnrefused") ||
    lower.includes("network error")
  );
}

function mapSetupError(raw: string): string {
  if (isDatabaseConnectionError(raw)) {
    return "first_setup_database_unreachable";
  }
  return raw;
}

export async function firstSetupAction(formData: FormData): Promise<FirstSetupActionResult> {
  const errorReturnPath = resolveErrorReturnPath(
    String(formData.get("errorReturnPath") ?? ""),
  );

  try {
    return await runFirstSetupAction(formData, errorReturnPath);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return fail(mapSetupError(message), errorReturnPath);
  }
}

async function runFirstSetupAction(
  formData: FormData,
  errorReturnPath: string,
): Promise<FirstSetupActionResult> {
  const companyName = String(formData.get("companyName") ?? "").trim();
  const displayName = String(formData.get("displayName") ?? "").trim();
  const emailRaw = String(formData.get("email") ?? "").trim();
  const email = emailRaw.toLowerCase();
  const password = String(formData.get("password") ?? "");
  const passwordConfirm = String(formData.get("passwordConfirm") ?? "");

  if (!companyName || companyName.length < 2) {
    return fail("first_setup_company_required", errorReturnPath);
  }
  if (!displayName) {
    return fail("first_setup_display_name_required", errorReturnPath);
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return fail("first_setup_email_invalid", errorReturnPath);
  }
  const policy = validatePasswordPolicy(password);
  if (policy === "too_short") {
    return fail("first_setup_password_too_short", errorReturnPath);
  }
  if (policy === "too_long") {
    return fail("first_setup_password_too_long", errorReturnPath);
  }
  if (password !== passwordConfirm) {
    return fail("first_setup_password_mismatch", errorReturnPath);
  }
  // Abgleich gegen bekannte Leaks (best-effort, blockiert nur bei Treffer).
  if (await isPasswordLeaked(password)) {
    return fail("first_setup_password_leaked", errorReturnPath);
  }

  const settings = await getDatabaseRuntimeSettings();
  if (requiresDatabaseSetup(settings)) {
    return { status: "success", redirectTo: "/configure/database?next=%2Fauth%2Flogin" };
  }
  if (!settings.serviceConfigured) {
    return fail("first_setup_service_key_missing", errorReturnPath);
  }

  if (!(await isFirstSetupRequired())) {
    return {
      status: "success",
      redirectTo: errorReturnPath === "/configure/database" ? errorReturnPath : "/auth/login",
    };
  }

  // Defensiver Quota-Check (gleicht den RPC-Check ab, vermeidet aber
  // einen halb-angelegten auth.user, falls das Limit bereits erreicht ist.
  const status = await getInstallationStatus();
  if (status.quotaReached) {
    return fail("first_setup_quota_reached", errorReturnPath);
  }

  const service = await createServiceRoleClient();

  // 1) Admin-User via Service-Role anlegen (sofort bestaetigt)
  const { data: created, error: createErr } = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: displayName },
  });
  if (createErr || !created?.user) {
    return fail(
      mapSetupError(createErr?.message ?? "first_setup_create_user_failed"),
      errorReturnPath,
    );
  }

  // 2) Einmal-Lizenzschluessel transparent ausstellen
  const licenseKey = `EE-FIRST-${crypto.randomUUID()}`;
  const { error: licenseErr } = await service
    .from("license_keys")
    .insert({
      license_key: licenseKey,
      label: `Ersteinrichtung ${companyName}`,
    });
  if (licenseErr) {
    return fail(licenseErr.message, errorReturnPath);
  }

  // 3) Mit dem neuen User in der Session anmelden, damit bootstrap_with_license()
  //    auth.uid() korrekt sieht und das Profil dem User zuordnen kann.
  const supabase = await createClient();
  const { error: signInErr } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (signInErr) {
    return fail(signInErr.message, errorReturnPath);
  }

  // 4) Tenant + Rollen + Profil anlegen
  const { error: bootstrapErr } = await supabase.rpc("bootstrap_with_license", {
    p_company_name: companyName,
    p_display_name: displayName,
    p_license_key: licenseKey,
  });
  if (bootstrapErr) {
    return fail(bootstrapErr.message, errorReturnPath);
  }

  return { status: "success", redirectTo: "/today" };
}
