/**
 * Aufbewahrungsregel fuer Versionsstaende.
 *
 * Automatische Staende sind auf NOTES_AUTO_VERSION_LIMIT begrenzt;
 * handgesicherte Staende bleiben unbegrenzt erhalten, weil sie eine
 * bewusste Entscheidung eines Menschen sind.
 */
import { NOTES_AUTO_VERSION_LIMIT } from "@/lib/notes/types";

export function selectVersionsToPrune(
  versions: { id: string; is_manual: boolean; created_at: string }[],
): string[] {
  const automatic = versions
    .filter((v) => !v.is_manual)
    .slice()
    .sort((a, b) => a.created_at.localeCompare(b.created_at));

  const excess = automatic.length - NOTES_AUTO_VERSION_LIMIT;
  if (excess <= 0) return [];
  return automatic.slice(0, excess).map((v) => v.id);
}
