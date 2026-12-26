/** Preview file name for HR documents — extension must come from storage path, not title. */
export function hrDocumentPreviewFileName(
  title: string | null | undefined,
  filePath: string | null | undefined,
): string {
  return filePath?.split("/").pop() || title || "dokument";
}
