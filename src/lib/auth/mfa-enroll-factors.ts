export type MfaFactorListItem = {
  id: string;
  status?: string | null;
  factor_type?: string | null;
};

export type ListedMfaFactors = {
  all?: MfaFactorListItem[] | null;
  totp?: MfaFactorListItem[] | null;
};

/**
 * Unverifizierte TOTP-Faktoren zum Aufräumen vor einem erneuten Enroll.
 * `listFactors().totp` enthält nur verifizierte Faktoren — die hängengebliebenen
 * liegen in `all`.
 */
export function unverifiedTotpFactorIds(
  data: ListedMfaFactors | null | undefined,
): string[] {
  return (data?.all ?? [])
    .filter((factor) => factor.factor_type !== "phone" && factor.factor_type !== "webauthn")
    .filter((factor) => factor.status !== "verified")
    .map((factor) => factor.id)
    .filter(Boolean);
}

export function resolveMfaClientErrorKey(
  error: { code?: string | null } | null | undefined,
  fallback: "enroll" | "verify",
):
  | "security.twoFactor.errorEnroll"
  | "security.twoFactor.errorVerify"
  | "security.twoFactor.errorTooManyFactors" {
  if (error?.code === "too_many_enrolled_mfa_factors") {
    return "security.twoFactor.errorTooManyFactors";
  }
  return fallback === "enroll"
    ? "security.twoFactor.errorEnroll"
    : "security.twoFactor.errorVerify";
}
