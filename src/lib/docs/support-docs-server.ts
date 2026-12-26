/**
 * Support documentation – filesystem reader for handbook (README) and articles.
 * Server-only.
 */

import fs from "node:fs";
import path from "node:path";
import { getDocLocaleFallback } from "@/i18n/getLocaleFallback";
import { DOCS_INDEX, getDocBySlug, type DocCategory } from "@/content/docs";
import { README_DOC_PATH, articleDocPath, slugFromDocPath } from "@/lib/docs/support-docs-paths";

export type SupportDocTreeEntry = {
  path: string;
  slug: string;
  label: string;
  category: DocCategory;
};

export type SupportDocTreeFolder = {
  id: DocCategory;
  labelKey: string;
  entries: SupportDocTreeEntry[];
};

export type SupportDocTree = {
  readme: SupportDocTreeEntry | null;
  folders: SupportDocTreeFolder[];
  paths: string[];
};

const DOCS_ROOT = path.join(process.cwd(), "src/content/docs");

const CATEGORY_ORDER: DocCategory[] = [
  "getting_started",
  "company_settings",
  "daily_work",
  "crm",
  "projects",
  "finance",
  "inventory",
  "hr",
  "planning",
  "documents",
  "templates",
  "email_integration",
  "permissions_roles",
  "data_hosting_self_hosted",
];

function safeRelativePath(relative: string): string | null {
  const decoded = decodeURIComponent(String(relative || "").trim());
  if (!decoded) return null;
  const normalized = path.posix.normalize(decoded.replace(/\\/g, "/"));
  if (
    normalized.startsWith("..") ||
    normalized.includes("/..") ||
    path.isAbsolute(normalized) ||
    normalized === ".."
  ) {
    return null;
  }
  return normalized;
}

function resolveLocaleDir(locale: string): string {
  const [primary, fallback] = getDocLocaleFallback(locale);
  for (const loc of [primary, fallback]) {
    const dir = path.join(DOCS_ROOT, loc);
    if (fs.existsSync(dir)) return dir;
  }
  return path.join(DOCS_ROOT, "de");
}

function readFileIfExists(filePath: string): string | null {
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) return null;
  return fs.readFileSync(filePath, "utf8");
}

export function buildSupportDocTree(locale: string): SupportDocTree {
  const localeDir = resolveLocaleDir(locale);
  const readmePath = path.join(localeDir, README_DOC_PATH);
  const readmeContent = readFileIfExists(readmePath);

  const readme: SupportDocTreeEntry | null = readmeContent
    ? {
        path: README_DOC_PATH,
        slug: "",
        label: "Handbuch",
        category: "getting_started",
      }
    : null;

  const byCategory = new Map<DocCategory, SupportDocTreeEntry[]>();
  const paths: string[] = [];

  if (readme) paths.push(README_DOC_PATH);

  for (const entry of DOCS_INDEX) {
    const docPath = articleDocPath(entry.slug);
    const filePath = path.join(localeDir, "articles", `${entry.slug}.md`);
    if (!readFileIfExists(filePath)) continue;
    const treeEntry: SupportDocTreeEntry = {
      path: docPath,
      slug: entry.slug,
      label: entry.slug.replace(/-/g, " "),
      category: entry.category,
    };
    const list = byCategory.get(entry.category) ?? [];
    list.push(treeEntry);
    byCategory.set(entry.category, list);
    paths.push(docPath);
  }

  const folders: SupportDocTreeFolder[] = CATEGORY_ORDER.map((id) => ({
    id,
    labelKey: `support.docs.category.${id}`,
    entries: byCategory.get(id) ?? [],
  })).filter((f) => f.entries.length > 0);

  return { readme, folders, paths };
}

export function readSupportDocContent(
  relativePath: string,
  locale: string,
): { content: string; path: string } {
  const safe = safeRelativePath(relativePath.split("#")[0]);
  if (!safe) throw new Error("Document not found");

  const [primary, fallback] = getDocLocaleFallback(locale);

  if (safe === README_DOC_PATH) {
    for (const loc of [primary, fallback]) {
      const full = path.join(DOCS_ROOT, loc, README_DOC_PATH);
      const content = readFileIfExists(full);
      if (content) return { content, path: README_DOC_PATH };
    }
    throw new Error("Document not found");
  }

  const slug = slugFromDocPath(safe);
  if (!slug || !getDocBySlug(slug)) throw new Error("Document not found");

  for (const loc of [primary, fallback]) {
    const full = path.join(DOCS_ROOT, loc, "articles", `${slug}.md`);
    const content = readFileIfExists(full);
    if (content) return { content, path: safe };
  }

  throw new Error("Document not found");
}
