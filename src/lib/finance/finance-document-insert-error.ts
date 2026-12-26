/** Postgres/PostgREST-Fehler eines Finance-Inserts auf UI-Fehlerkeys. */
export function mapFinanceDocumentInsertError(
  error: { code?: string | null; message?: string | null } | null | undefined,
): string {
  if (!error) return "creation_failed";
  if (error.code === "23505") return "duplicate_number";
  const message = error.message ?? "";
  if (error.code === "23503" && /currency/i.test(message)) return "invalid_currency";
  return "creation_failed";
}
