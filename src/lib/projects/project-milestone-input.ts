import { parseYmd } from "@/lib/projects/project-timeline";

/** Fehlerschlüssel von `validateMilestoneInput`. */
export type MilestoneInputError = "TITLE_REQUIRED" | "DUE_REQUIRED" | "INVALID_DATE";

/**
 * Ohne Datenbank prüfbar — deshalb getrennt von der Server-Action. Eine
 * "use server"-Datei darf laut Next.js-Compiler nur async Funktionen exportieren.
 */
export function validateMilestoneInput(
  title: string,
  dueDate: string,
): MilestoneInputError | null {
  if (!title.trim()) return "TITLE_REQUIRED";
  if (!dueDate.trim()) return "DUE_REQUIRED";
  if (!parseYmd(dueDate)) return "INVALID_DATE";
  return null;
}
