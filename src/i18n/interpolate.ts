/**
 * Ersetzt Platzhalter in Übersetzungsstrings.
 * Unterstützt `{{name}}` (Finance/Phase-2-Hub) und `{name}` (Rest der App).
 */
export function interpolateMessage(
  template: string,
  vars?: Record<string, string | number>,
): string {
  if (!vars) return template;
  return template
    .replace(/\{\{(\w+)\}\}/g, (_, key) => String(vars[key] ?? `{{${key}}}`))
    .replace(/\{(\w+)\}/g, (_, key) => String(vars[key] ?? `{${key}}`));
}
