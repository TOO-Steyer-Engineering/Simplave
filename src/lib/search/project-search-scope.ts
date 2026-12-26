import { sanitizeFolderKey } from "@/lib/files/cases-space";
import { normalizeRelativePath } from "@/lib/files/ocis-paths";
import { PROJECT_FILES_ROOT, PROJECT_INTERN_SUFFIX } from "@/lib/files/project-files-path";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PROJECT_DETAIL_RE =
  /^\/dashboard\/projects\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/|$)/i;

export function parseProjectSearchScope(pathname: string): string | null {
  const match = PROJECT_DETAIL_RE.exec(pathname);
  return match?.[1] ?? null;
}

export function parseGlobalSearchProjectIdParam(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!UUID_RE.test(trimmed)) return null;
  return trimmed.toLowerCase();
}

export function splitProjectSpacePath(
  spacePath: string,
): { projectKey: string; relative: string } | null {
  let normalized: string;
  try {
    normalized = normalizeRelativePath(spacePath);
  } catch {
    return null;
  }
  const prefix = `${PROJECT_FILES_ROOT}/`;
  if (normalized === PROJECT_FILES_ROOT || !normalized.startsWith(prefix)) return null;
  const rest = normalized.slice(prefix.length);
  const slash = rest.indexOf("/");
  // `Projekte/{Projekt}-Intern/…` gehört zum selben Projekt (interner Bereich).
  const withoutIntern = (key: string) =>
    key.endsWith(PROJECT_INTERN_SUFFIX) ? key.slice(0, -PROJECT_INTERN_SUFFIX.length) : key;
  if (slash < 0) {
    return rest === "" ? null : { projectKey: withoutIntern(rest), relative: "" };
  }
  const projectKey = withoutIntern(rest.slice(0, slash));
  if (projectKey === "") return null;
  return { projectKey, relative: rest.slice(slash + 1) };
}

export function projectFileSearchHref(projectId: string, relative: string): string {
  let rel = "";
  try {
    rel = normalizeRelativePath(relative);
  } catch {
    rel = "";
  }
  const slash = rel.lastIndexOf("/");
  const dir = slash >= 0 ? rel.slice(0, slash) : "";
  const name = slash >= 0 ? rel.slice(slash + 1) : rel;
  const params = new URLSearchParams();
  params.set("tab", "dateien");
  params.set("path", dir);
  if (name) params.set("preview", name);
  return `/dashboard/projects/${projectId}?${params.toString()}`;
}

export function resolveProjectIdForFilesKey(
  projects: readonly { id: string; name: string }[],
  projectKey: string,
): string | null {
  const hits = projects.filter((p) => sanitizeFolderKey(p.name) === projectKey);
  return hits.length === 1 ? hits[0].id : null;
}
