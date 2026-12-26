import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  isInternalDocHref,
  slugFromDocPath,
  supportDocSlugFromPathname,
} from "@/lib/docs/support-docs-paths";

const DOCS_ROOT = resolve(__dirname, "../../../content/docs");
const APP_ROUTE_MARKDOWN_LINK = /\]\((\/[^)]+)\)/g;

function walkMarkdownFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walkMarkdownFiles(full));
    else if (entry.name.endsWith(".md")) files.push(full);
  }
  return files;
}

describe("isInternalDocHref", () => {
  it("treats article paths with section hashes as handbook links", () => {
    expect(isInternalDocHref("articles/self-hosted-mode-and-database.md#modus")).toBe(true);
    expect(isInternalDocHref("articles/templates-overview.md#rendering")).toBe(true);
  });

  it("treats same-document hashes as handbook links", () => {
    expect(isInternalDocHref("#modus")).toBe(true);
  });

  it("does not treat app routes as handbook links", () => {
    expect(isInternalDocHref("/settings/data-hosting/mode")).toBe(false);
    expect(isInternalDocHref("/settings/data-hosting/database")).toBe(false);
    expect(isInternalDocHref("/settings/data-hosting/status")).toBe(false);
  });
});

describe("slugFromDocPath", () => {
  it("strips a section hash", () => {
    expect(slugFromDocPath("articles/self-hosted-mode-and-database.md#modus")).toBe(
      "self-hosted-mode-and-database",
    );
  });
});

describe("supportDocSlugFromPathname", () => {
  it("returns undefined on the handbook index", () => {
    expect(supportDocSlugFromPathname("/support/docs")).toBeUndefined();
    expect(supportDocSlugFromPathname("/support/docs/")).toBeUndefined();
  });

  it("reads the article slug from a shareable docs URL", () => {
    expect(supportDocSlugFromPathname("/support/docs/settings-navigation")).toBe(
      "settings-navigation",
    );
  });
});

describe("support docs route structure", () => {
  it("hosts SupportDocsHandbook in the shared layout, not in the page slots", () => {
    const appDocs = resolve(__dirname, "../../../app/(main)/support/docs");
    const layout = readFileSync(join(appDocs, "layout.tsx"), "utf8");
    const indexPage = readFileSync(join(appDocs, "page.tsx"), "utf8");
    const slugPage = readFileSync(join(appDocs, "[slug]/page.tsx"), "utf8");

    expect(layout).toContain("SupportDocsHandbook");
    expect(indexPage).not.toContain("SupportDocsHandbook");
    expect(slugPage).not.toContain("SupportDocsHandbook");
  });
});

describe("support handbook markdown", () => {
  it("does not link to app routes", () => {
    const hits: string[] = [];
    for (const file of walkMarkdownFiles(DOCS_ROOT)) {
      const rel = relative(DOCS_ROOT, file);
      const text = readFileSync(file, "utf8");
      for (const match of text.matchAll(APP_ROUTE_MARKDOWN_LINK)) {
        hits.push(`${rel}: ${match[1]}`);
      }
    }
    expect(hits).toEqual([]);
  });
});

describe("support handbook go-to-market", () => {
  it("does not publish Plus, grace, or plan-change articles", async () => {
    const { DOCS_INDEX } = await import("@/content/docs");
    const slugs = DOCS_INDEX.map((e) => e.slug);
    expect(slugs).not.toContain("plus-marketplace-and-licenses");
    expect(slugs).not.toContain("grace-policy-and-suspension");
    expect(slugs).not.toContain("downgrade-export-guide");
  });

  it("keeps index table columns on a fixed 20/52/28 layout", () => {
    const css = readFileSync(resolve(__dirname, "../../../app/globals.css"), "utf8");
    expect(css).toContain("table-layout: fixed");
    expect(css).toContain("thead tr th:nth-child(3):last-child");
    expect(css).toMatch(/width:\s*20%/);
    expect(css).toMatch(/width:\s*52%/);
    expect(css).toMatch(/width:\s*28%/);
  });

  it("orders German handbook sections like the sidebar", () => {
    const readme = readFileSync(resolve(DOCS_ROOT, "de/README.md"), "utf8");
    const headings = [...readme.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
    expect(headings).toEqual([
      "Schnellstart",
      "Unternehmen & Stammdaten",
      "Alltag",
      "CRM",
      "Projekte",
      "Partner",
      "Finanzen",
      "Lager",
      "Personal",
      "Einsatz",
      "Dokumente",
      "Einstellungen",
      "Hilfe & Tickets",
    ]);
    expect(readme).not.toMatch(/Marketplace|Downgrade|Plus Marketplace/i);
  });
});
