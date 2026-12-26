import { relativizeCaseEntries, sanitizeFolderKey } from "./cases-space";
import { normalizeRelativePath } from "./ocis-paths";

/** Wurzel im Unternehmens-Space — ein Ordner pro Projekt darunter. */
export const PROJECT_FILES_ROOT = "Projekte";

export function projectFilesRootPath(projectName: string): string {
  return `${PROJECT_FILES_ROOT}/${sanitizeFolderKey(projectName)}`;
}

/** Anhang des internen Geschwisterordners: nur das Team sieht ihn, Externe nie. */
export const PROJECT_INTERN_SUFFIX = "-Intern";

/** `Projekte/{Projekt}-Intern` — liegt neben dem Projektordner und wird nie freigegeben. */
export function projectInternRootPath(projectName: string): string {
  return `${projectFilesRootPath(projectName)}${PROJECT_INTERN_SUFFIX}`;
}

/**
 * Space-Pfad aus Explorer-Wurzel und relativem Pfad.
 *
 * `joinRelativePath` nimmt nur ein Namenssegment. Hier darf `relative` selbst
 * Unterordner enthalten (`Mail/scan.pdf`); `normalizeRelativePath` bleibt die
 * Grenze gegen `..`.
 */
export function explorerAbsolutePath(rootPath: string, relative: string): string {
  const rel = normalizeRelativePath(relative);
  const root = normalizeRelativePath(rootPath);
  if (root === "") return rel;
  return rel === "" ? root : normalizeRelativePath(`${root}/${rel}`);
}

export function relativizeExplorerEntries<T extends { name: string; path: string }>(
  rootPath: string,
  entries: T[],
): T[] {
  const root = normalizeRelativePath(rootPath);
  if (root === "") return entries;
  return relativizeCaseEntries(root, entries);
}
