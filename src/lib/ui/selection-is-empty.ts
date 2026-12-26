/** True when the browser text selection is empty (or whitespace only). */
export function selectionIsEmpty(): boolean {
  return !window.getSelection()?.toString().trim();
}
