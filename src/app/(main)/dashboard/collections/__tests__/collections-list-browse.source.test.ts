/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const clientPath = join(
  process.cwd(),
  "src/app/(main)/dashboard/collections/CollectionsListClient.tsx",
);
const pagePath = join(process.cwd(), "src/app/(main)/dashboard/collections/page.tsx");
const actionsPath = join(process.cwd(), "src/app/(main)/dashboard/collections/actions.ts");

describe("Collections list browse parity", () => {
  it("hat Filter-Popover, Spalten-Sortierung und Context-Row ohne Archiv-Spalte", () => {
    const src = readFileSync(clientPath, "utf8");
    expect(src).toContain("ListBrowseFiltersPopover");
    expect(src).toContain("AppTableContextRow");
    expect(src).toContain("filterCollectionBrowseRows");
    expect(src).toContain("sortCollectionBrowseRows");
    expect(src).toContain('sort === "name"');
    expect(src).toContain('sort === "description"');
    expect(src).toContain('sort === "projects"');
    expect(src).toContain("toggleCollectionFavorite");
    expect(src).toContain("collections.open");
    expect(src).toContain("collections.addToFavorites");
    expect(src).toContain("collections.archive");
    expect(src).not.toMatch(/AppTableHead className="w-12"/);
  });

  it("lädt Favoriten-IDs auf der List-Page und toggelt per Action", () => {
    const page = readFileSync(pagePath, "utf8");
    const actions = readFileSync(actionsPath, "utf8");
    expect(page).toContain("work_collection_favorites");
    expect(page).toContain("favoriteIds");
    expect(actions).toContain("export async function toggleCollectionFavorite");
    expect(actions).toContain("work_collection_favorites");
  });
});
