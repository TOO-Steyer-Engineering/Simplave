/** @vitest-environment node */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  join(
    process.cwd(),
    "database/migrations/20260914160000_project_photos_and_workspace_prefs.sql",
  ),
  "utf8",
);

describe("project photos and workspace prefs migration", () => {
  it("adds photo_url, project-photos bucket, and workspace prefs table", () => {
    expect(sql).toContain("photo_url");
    expect(sql).toContain("project-photos");
    expect(sql).toContain("projects_workspace_user_prefs");
    expect(sql).toContain("list_collapsed");
  });

  it("scopes project-photos write policies to tenant path prefix", () => {
    expect(sql).toMatch(
      /project_photos_read[\s\S]*FOR SELECT USING \(bucket_id = 'project-photos'\)/,
    );
    expect(sql).toMatch(
      /project_photos_insert[\s\S]*split_part\(name, '\/', 1\) = public\.current_tenant_id\(\)::text/,
    );
    expect(sql).toMatch(
      /project_photos_update[\s\S]*USING \([\s\S]*split_part\(name, '\/', 1\) = public\.current_tenant_id\(\)::text[\s\S]*WITH CHECK \([\s\S]*split_part\(name, '\/', 1\) = public\.current_tenant_id\(\)::text/,
    );
    expect(sql).toMatch(
      /project_photos_delete[\s\S]*split_part\(name, '\/', 1\) = public\.current_tenant_id\(\)::text/,
    );
  });
});
