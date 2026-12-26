import { sanitizeFolderKey } from "./cases-space";
import { explorerAbsolutePath, projectFilesRootPath, projectInternRootPath } from "./project-files-path";
import { isSensitiveSiteDocumentName } from "./site-document-guard";

export type ProjectFolderTemplateEntry = { key: string; system: boolean };

export const PROJECT_FOLDER_TEMPLATE_MAIL_KEY = "Mail";

export const DEFAULT_PROJECT_FOLDER_TEMPLATE: ProjectFolderTemplateEntry[] = [
  { key: PROJECT_FOLDER_TEMPLATE_MAIL_KEY, system: true },
  { key: "Lieferanten", system: false },
  { key: "Verträge", system: false },
  { key: "Pläne", system: false },
  { key: "Fotos", system: false },
  { key: "Protokolle", system: false },
  { key: "Aufmaß", system: false },
  { key: "Abnahme", system: false },
  { key: "Nachträge", system: false },
];

function isMailKey(key: string): boolean {
  return key.toLocaleLowerCase("de") === PROJECT_FOLDER_TEMPLATE_MAIL_KEY.toLocaleLowerCase("de");
}

export function parseProjectFolderTemplate(
  raw: unknown,
):
  | { ok: true; entries: ProjectFolderTemplateEntry[] }
  | { ok: false; error: "invalid" | "duplicate" | "empty" | "reserved" } {
  if (!Array.isArray(raw)) return { ok: false, error: "invalid" };
  if (raw.length === 0) return { ok: false, error: "empty" };

  const entries: ProjectFolderTemplateEntry[] = [];
  const seen = new Set<string>();

  for (const item of raw) {
    if (item === null || typeof item !== "object" || !("key" in item)) {
      return { ok: false, error: "invalid" };
    }
    const keyRaw = (item as { key: unknown }).key;
    if (typeof keyRaw !== "string") return { ok: false, error: "invalid" };
    const key = sanitizeFolderKey(keyRaw);
    if (key === "vorgang") return { ok: false, error: "reserved" };
    const systemRaw = "system" in item ? (item as { system: unknown }).system : false;
    if (typeof systemRaw !== "boolean") return { ok: false, error: "invalid" };
    const mail = isMailKey(key);
    if (systemRaw && !mail) return { ok: false, error: "invalid" };
    const normalizedKey = mail ? PROJECT_FOLDER_TEMPLATE_MAIL_KEY : key;
    const fold = normalizedKey.toLocaleLowerCase("de");
    if (seen.has(fold)) return { ok: false, error: "duplicate" };
    seen.add(fold);
    entries.push({ key: normalizedKey, system: mail ? true : systemRaw });
  }

  if (entries.length === 0) return { ok: false, error: "empty" };
  if (!entries.some((entry) => entry.key === PROJECT_FOLDER_TEMPLATE_MAIL_KEY)) {
    entries.unshift({ key: PROJECT_FOLDER_TEMPLATE_MAIL_KEY, system: true });
  }
  return { ok: true, entries };
}

/**
 * Gehört ein Vorlagen- oder vorhandener Ordner in den internen Bereich? Mail, Verträge,
 * Nachträge, Angebote, Rechnungen … (kaufmännische Namen) und Lieferanten.
 */
export function isInternProjectFolderName(name: string): boolean {
  if (isMailKey(name)) return true;
  if (isSensitiveSiteDocumentName(name)) return true;
  return name.toLocaleLowerCase("de").startsWith("lieferant");
}

export function templateChildPath(projectName: string, key: string): string {
  const root = isInternProjectFolderName(key)
    ? projectInternRootPath(projectName)
    : projectFilesRootPath(projectName);
  return explorerAbsolutePath(root, key);
}
