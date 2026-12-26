/**
 * P5: Load markdown article content from filesystem.
 * Server-only – uses fs.
 * Locale-aware: loads from docs/<locale>/articles, falls back to en or de.
 */

import { readFile } from "fs/promises";
import { join } from "path";
import { existsSync } from "fs";
import { getDocLocaleFallback } from "@/i18n/getLocaleFallback";
import { DOCS_INDEX, getDocBySlug } from "@/content/docs";

const DOCS_ROOT = join(process.cwd(), "src/content/docs");

export async function loadArticleContent(
  slug: string,
  locale: string = "de"
): Promise<string | null> {
  const entry = getDocBySlug(slug);
  if (!entry) return null;
  const fallbacks = getDocLocaleFallback(locale);
  for (const loc of fallbacks) {
    const dir = join(DOCS_ROOT, loc, "articles");
    const path = join(dir, `${slug}.md`);
    if (existsSync(path)) {
      try {
        const raw = await readFile(path, "utf-8");
        return raw;
      } catch {
        continue;
      }
    }
  }
  return null;
}

export function getAllDocSlugs(): string[] {
  return DOCS_INDEX.map((e) => e.slug);
}
