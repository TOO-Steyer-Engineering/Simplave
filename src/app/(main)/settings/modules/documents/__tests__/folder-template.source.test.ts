import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const dir = join(process.cwd(), "src/app/(main)/settings/modules/documents");
const oldPage = join(
  process.cwd(),
  "src/app/(main)/settings/modules/projects/docs-categories/page.tsx",
);

describe("project folder template in documents settings", () => {
  it("Dokumente-Seite enthaelt die Projekt-Ordnerstruktur", () => {
    const page = readFileSync(join(dir, "page.tsx"), "utf8");
    expect(page).toMatch(/ProjectFolderTemplateClient/);
    expect(page).toMatch(/project_folder_template/);
    expect(page).not.toMatch(/common\.comingSoon/);
  });

  it("Actions pruefen documents.platform.manage und files.write beim Anwenden", () => {
    const src = readFileSync(join(dir, "actions.ts"), "utf8");
    expect(src).toMatch(/DOCUMENTS_PLATFORM_MANAGE/);
    expect(src).toMatch(/saveProjectFolderTemplate/);
    expect(src).toMatch(/applyProjectFolderTemplate/);
    expect(src).toMatch(/files_write/);
    expect(src).toMatch(/ensureProjectTemplateFolders/);
  });

  it("alte Projekte-Route leitet auf Dokumente um", () => {
    const page = readFileSync(oldPage, "utf8");
    expect(page).toMatch(/redirect/);
    expect(page).toMatch(/settings\.modules\.documents/);
    expect(page).not.toMatch(/ProjectFolderTemplateClient/);
  });
});
