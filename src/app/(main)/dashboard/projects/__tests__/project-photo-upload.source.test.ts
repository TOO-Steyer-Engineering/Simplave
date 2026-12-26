/** @vitest-environment node */

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const projectsDir = join(dirname(fileURLToPath(import.meta.url)), "..");

function read(relativeFromProjects: string) {
  return readFileSync(join(projectsDir, relativeFromProjects), "utf8");
}

describe("project photo upload", () => {
  it("route uses project-photos bucket and projects.write gate", () => {
    const route = read("[projectId]/photo/route.ts");
    expect(route).toContain("project-photos");
    expect(route).toMatch(/hasAnyPermission/);
    expect(route).toMatch(/projects\.write/);
    expect(route).toMatch(/projects\.manage/);
    expect(route).toContain("export async function POST");
    expect(route).toContain("export async function DELETE");
  });

  it("ProjectFormDialog embeds ProjectPhotoField in page layout", () => {
    const form = read("../../../../components/projects/ProjectFormDialog.tsx");
    expect(form).toContain("ProjectPhotoField");
    expect(form).toMatch(/layout === "page"/);
    expect(form).toContain("photo_url");
    expect(form).toContain("flex items-start gap-6");
    expect(form).toContain("w-10 shrink-0");
    expect(form).not.toContain("formDialogPairClass");
  });

  it("ProjectPhotoField posts multipart photo to project photo route", () => {
    const field = read("../../../../components/projects/ProjectPhotoField.tsx");
    expect(field).toContain('formData.append("photo", file)');
    expect(field).toContain("/dashboard/projects/${projectId}/photo");
    expect(field).toContain('method: "DELETE"');
    expect(field).toContain("projects.photo.removeFailed");
  });

  it("Overview and ProjectFormDialog gate photo with projects.write OR projects.manage", () => {
    const overview = read("[projectId]/page.tsx");
    expect(overview).toMatch(/canEditPhoto/);
    expect(overview).toMatch(/hasAnyPermission\(supabase,\s*\["projects\.write",\s*"projects\.manage"\]\)/);

    const form = read("../../../../components/projects/ProjectFormDialog.tsx");
    expect(form).toMatch(/canEditPhoto/);
    expect(form).toMatch(/canEditPhoto \?\? !readOnly/);
  });
});
