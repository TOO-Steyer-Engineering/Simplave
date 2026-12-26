export function indexEmployeeIdsByUserId(
  rows: Array<{ id: string; user_id: string | null }>,
): Map<string, string> {
  const map = new Map<string, string>();
  for (const row of rows) {
    if (row.user_id) map.set(row.user_id, row.id);
  }
  return map;
}
