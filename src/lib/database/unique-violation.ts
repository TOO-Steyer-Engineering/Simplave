/** Postgres unique_violation und typische PostgREST-Texte. */
export function isUniqueConstraintError(
  error: { code?: string; message?: string } | null | undefined,
): boolean {
  if (!error) return false;
  if (error.code === "23505") return true;
  return /duplicate key|unique constraint|already exists/i.test(error.message ?? "");
}
