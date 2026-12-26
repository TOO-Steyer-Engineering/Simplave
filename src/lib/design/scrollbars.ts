/** Default: dezente native Scrollbars (Design-Einstellung kann sie ausblenden). */
export const DEFAULT_SHOW_SCROLLBARS = true;

export function resolveShowScrollbars(value: unknown): boolean {
  if (value === false) return false;
  return DEFAULT_SHOW_SCROLLBARS;
}

/** Single Writer für `html.scrollbars-hidden` (SSR-Client via DocumentThemeSync + Design-Live-Vorschau). */
export function applyScrollbarsVisibilityToDocument(
  root: HTMLElement,
  showScrollbars: boolean
): void {
  root.classList.toggle("scrollbars-hidden", !showScrollbars);
}
