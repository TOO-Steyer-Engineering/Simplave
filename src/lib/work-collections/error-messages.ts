export const COLLECTIONS_KNOWN_ERROR_CODES = new Set([
  "auth",
  "no_tenant",
  "forbidden",
  "invalid_name",
  "invalid_item_type",
  "duplicate_item",
  "owner_member",
  "notes_forbidden",
  "not_found",
  "update_failed",
  "invalid_grantee",
]);

export function collectionsErrorMessage(t: (key: string) => string, code: string): string {
  return t(
    `collections.errors.${COLLECTIONS_KNOWN_ERROR_CODES.has(code) ? code : "unknown"}`,
  );
}
