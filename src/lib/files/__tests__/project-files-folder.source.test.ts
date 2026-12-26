import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = readFileSync(
  join(process.cwd(), "src/lib/files/project-files-folder.server.ts"),
  "utf8",
);

describe("project-files-folder.server source", () => {
  it("legt den Baum unter projectFilesRootPath an und baut den Dateien-Href", () => {
    expect(src).toMatch(/projectFilesRootPath/);
    expect(src).toMatch(/ensureTenantSpace/);
    expect(src).toMatch(/createFolder/);
    expect(src).toMatch(/Routes\.files\.root/);
    expect(src).toMatch(/driveId/);
    expect(src).not.toMatch(/project_documents/);
    expect(src).not.toMatch(/FILES_ENTITY_KINDS/);
    expect(src).toMatch(/ensureProjectTemplateFolders/);
    expect(src).toMatch(/project_folder_template/);
  });
});
