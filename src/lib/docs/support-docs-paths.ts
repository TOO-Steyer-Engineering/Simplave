export const README_DOC_PATH = "README.md";

const SUPPORT_DOCS_BASE = "/support/docs";

export function articleDocPath(slug: string): string {
  return `articles/${slug}.md`;
}

export function slugFromDocPath(docPath: string): string | null {
  const pathOnly = docPath.split("#")[0];
  const match = pathOnly.match(/^articles\/(.+)\.md$/);
  return match?.[1] ?? null;
}

/** Article slug from a handbook URL, or undefined on the index. */
export function supportDocSlugFromPathname(pathname: string): string | undefined {
  const pathOnly = pathname.split("#")[0];
  if (pathOnly === SUPPORT_DOCS_BASE || pathOnly === `${SUPPORT_DOCS_BASE}/`) {
    return undefined;
  }
  if (!pathOnly.startsWith(`${SUPPORT_DOCS_BASE}/`)) return undefined;
  const rest = pathOnly.slice(SUPPORT_DOCS_BASE.length + 1);
  if (!rest || rest.includes("/")) return undefined;
  return decodeURIComponent(rest);
}

/** Handbook links that stay in the docs panel (not app routes). Hash is ignored. */
export function isInternalDocHref(href: string): boolean {
  const pathOnly = href.split("#")[0];
  if (!pathOnly) return href.startsWith("#");
  return (
    pathOnly === README_DOC_PATH ||
    (pathOnly.endsWith(".md") && (pathOnly.startsWith("articles/") || !pathOnly.includes("/")))
  );
}
