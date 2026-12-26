/** Auth-UUIDs oder 8-Zeichen-Kürzel — nie als Personenname anzeigen. */
export function isOpaqueUserIdLabel(label: string, userId?: string): boolean {
  const value = label.trim();
  if (!value) return true;
  if (userId && (value === userId || value === userId.slice(0, 8))) return true;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    return true;
  }
  if (/^[0-9a-f]{8}$/i.test(value)) return true;
  return false;
}
