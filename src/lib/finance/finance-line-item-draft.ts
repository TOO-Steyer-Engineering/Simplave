export function isCompleteLineDraft(draft: { description: string; unitPrice: string }): boolean {
  return draft.description.trim().length > 0 && draft.unitPrice.trim().length > 0;
}
