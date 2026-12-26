import { PROJECT_FILES_ROOT, PROJECT_INTERN_SUFFIX } from "./project-files-path";

/**
 * Sichtbarkeit für externe Projektmitglieder, nur aus dem Pfad im Unternehmens-Space:
 * - `Projekte/{Projekt}/…`        → "shown" (liegt im freigegebenen Projektordner)
 * - `Projekte/{Projekt}-Intern/…` → "hidden" (interner Bereich)
 * Der Projektordner selbst und alles außerhalb von `Projekte/` → null (kein Umschalter).
 */
export type ProjectExternalVisibility = "shown" | "hidden";

export function projectExternalVisibility(path: string): ProjectExternalVisibility | null {
  const parts = path.split("/").filter((part) => part !== "");
  if (parts.length < 3 || parts[0] !== PROJECT_FILES_ROOT) return null;
  return parts[1].endsWith(PROJECT_INTERN_SUFFIX) && parts[1].length > PROJECT_INTERN_SUFFIX.length
    ? "hidden"
    : "shown";
}

/** Gegenstück im anderen Bereich: aus `Projekte/A/x/y` wird `Projekte/A-Intern/x/y` und zurück. */
export function projectExternalTogglePath(path: string): string | null {
  const visibility = projectExternalVisibility(path);
  if (visibility === null) return null;
  const parts = path.split("/").filter((part) => part !== "");
  parts[1] =
    visibility === "hidden"
      ? parts[1].slice(0, -PROJECT_INTERN_SUFFIX.length)
      : `${parts[1]}${PROJECT_INTERN_SUFFIX}`;
  return parts.join("/");
}
