/**
 * Mapping von Error-Codes (Server-Action) -> i18n-Keys.
 */
export const FIRST_SETUP_ERROR_CODE_TO_KEY: Record<string, string> = {
  first_setup_company_required: "auth.firstSetup.errors.companyRequired",
  first_setup_display_name_required: "auth.firstSetup.errors.displayNameRequired",
  first_setup_email_invalid: "auth.firstSetup.errors.emailInvalid",
  first_setup_password_too_short: "auth.firstSetup.errors.passwordTooShort",
  first_setup_password_too_long: "auth.firstSetup.errors.passwordTooLong",
  first_setup_password_leaked: "auth.firstSetup.errors.passwordLeaked",
  first_setup_password_mismatch: "auth.firstSetup.errors.passwordMismatch",
  first_setup_service_key_missing: "auth.firstSetup.errors.serviceKeyMissing",
  first_setup_database_unreachable: "auth.firstSetup.errors.databaseUnreachable",
  first_setup_create_user_failed: "auth.firstSetup.errors.createUserFailed",
  first_setup_quota_reached: "auth.firstSetup.errors.quotaReached",
};

export function decodeFirstSetupErrorRaw(raw: string | null): string | null {
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export function resolveFirstSetupErrorMessage(
  raw: string | null,
  t: (key: string) => string,
): string | null {
  const decoded = decodeFirstSetupErrorRaw(raw);
  if (!decoded) return null;
  const key = FIRST_SETUP_ERROR_CODE_TO_KEY[decoded];
  if (key) {
    const translated = t(key);
    return translated === key ? null : translated;
  }
  return decoded;
}
