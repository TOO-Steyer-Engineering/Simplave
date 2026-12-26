import { sanitizeFolderKey } from "@/lib/files/cases-space";
import { PROJECT_FILES_ROOT, PROJECT_INTERN_SUFFIX } from "@/lib/files/project-files-path";

/** Ersetzt Pfadtrenner im Dateinamen (kein sanitizeFolderKey). */
function sanitizeMailFileName(fileName: string): string {
  return fileName.replace(/[/\\]/g, "-");
}

/**
 * oCIS-Zielpfad: Projekte/<Projekt>-Intern/Mail/<YYYY-MM-DD>-<Betreff-kurz>/<Dateiname>
 * (Mail ist intern: externe Projektmitglieder sehen nur den Projektordner.)
 */
export function buildProjectMailCopyPath(input: {
  projectName: string;
  receivedAt: Date;
  subject: string;
  fileName: string;
}): string {
  const projectKey = sanitizeFolderKey(input.projectName);
  const datePart = input.receivedAt.toISOString().slice(0, 10);
  const subjectKey = sanitizeFolderKey(input.subject.slice(0, 60));
  const safeFileName = sanitizeMailFileName(input.fileName);
  return `${PROJECT_FILES_ROOT}/${projectKey}${PROJECT_INTERN_SUFFIX}/Mail/${datePart}-${subjectKey}/${safeFileName}`;
}
