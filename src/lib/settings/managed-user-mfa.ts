export type ManagedMfaFactor = {
  id: string;
  status?: string | null;
  factor_type?: string | null;
  created_at?: string | null;
};

export function hasVerifiedMfaFactor(factors: readonly ManagedMfaFactor[]): boolean {
  return factors.some((factor) => factor.status === "verified");
}

/** Pending or verified — admin reset must clear stuck enrollments too. */
export function hasAnyMfaFactor(factors: readonly ManagedMfaFactor[]): boolean {
  return factors.length > 0;
}

/** Earliest verified factor creation time — used for audit timeline backfill. */
export function earliestVerifiedMfaEnrolledAt(
  factors: readonly ManagedMfaFactor[],
): string | null {
  const timestamps = factors
    .filter((factor) => factor.status === "verified" && factor.created_at)
    .map((factor) => Date.parse(factor.created_at as string))
    .filter((value) => Number.isFinite(value));
  if (timestamps.length === 0) return null;
  return new Date(Math.min(...timestamps)).toISOString();
}

export function shouldRevokeSessionsOnMfaReset(
  actorUserId: string,
  targetUserId: string,
): boolean {
  return actorUserId !== targetUserId;
}
