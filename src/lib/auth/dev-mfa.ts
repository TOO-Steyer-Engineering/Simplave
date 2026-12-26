/**
 * Dev-/Test-Workaround fuer den Login-2FA-Schritt.
 *
 * Damit das OTP-/MFA-UI auch ohne echte Authenticator-App jederzeit getestet
 * werden kann, akzeptiert EIN fest definierter Test-Benutzer einen statischen
 * Code. Dies ist ausschliesslich ausserhalb von Production aktiv und gilt nur
 * fuer diese eine, fest hinterlegte E-Mail – niemals fuer reale Benutzer.
 */

/** Einziger Benutzer, fuer den der statische OTP-Code gilt. */
export const DEV_MFA_EMAIL = "test-admin@local.test.invalid";

/** Fest hinterlegter Test-OTP-Code (nur Dev/Test). */
export const DEV_MFA_CODE = "666666";

/** Aktiv nur ausserhalb von Production-Builds. */
export function isDevMfaEnabled(): boolean {
  return process.env.NODE_ENV !== "production";
}

/** True, wenn fuer diese E-Mail der statische OTP-Workaround greift. */
export function isDevMfaUserEmail(email: string | null | undefined): boolean {
  return (
    isDevMfaEnabled() &&
    (email ?? "").trim().toLowerCase() === DEV_MFA_EMAIL
  );
}
