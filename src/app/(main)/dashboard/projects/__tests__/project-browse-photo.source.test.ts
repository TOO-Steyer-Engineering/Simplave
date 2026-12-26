/** @vitest-environment node */

import { describe, expect, it } from "vitest";
import { PROJECT_BROWSE_SELECT } from "../_lib/load-project-browse-data";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const projectsDir = join(dirname(fileURLToPath(import.meta.url)), "..");

function read(relativeFromProjects: string) {
  return readFileSync(join(projectsDir, relativeFromProjects), "utf8");
}

describe("project browse photo_url", () => {
  it("includes photo_url in PROJECT_BROWSE_SELECT", () => {
    expect(PROJECT_BROWSE_SELECT).toMatch(/photo_url/);
  });

  it("shows AvatarImage in full list and rail when photo_url is set", () => {
    const list = read("ProjectsBrowseList.tsx");
    expect(list).toContain("AvatarImage");
    expect(list).toContain("project.photo_url");
  });

  it("rail hover preview shows photo up to 400px when photo_url is set", () => {
    const list = read("ProjectsBrowseList.tsx");
    expect(list).toContain("HoverCard");
    expect(list).toContain("HoverCardContent");
    expect(list).toContain("max-w-[400px]");
    expect(list).toContain("max-h-[35vh]");
    expect(list).not.toContain("max-w-[800px]");
    expect(list).not.toContain("max-h-[70vh]");
    expect(list).toContain("photo_url");
    expect(list).toMatch(/photoUrl/);
  });
});
