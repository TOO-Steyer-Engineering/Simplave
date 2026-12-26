export function requireMailJobInsert(error: { message: string } | null): void {
  if (error) {
    throw new Error(`mail.jobs insert failed: ${error.message}`);
  }
}

export function fileSuggestJobLastErrorFromRows(
  rows: Array<{ last_error?: string | null }>,
): string | null {
  for (const row of rows) {
    const text = row.last_error?.trim();
    if (text) return text;
  }
  return null;
}
