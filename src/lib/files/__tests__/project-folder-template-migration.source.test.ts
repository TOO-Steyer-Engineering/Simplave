/** @vitest-environment node */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  join(process.cwd(), "database/migrations/20260915100000_project_folder_template.sql"),
  "utf8",
);

describe("project folder template migration", () => {
  it("adds jsonb template with Mail and without finance folders", () => {
    expect(sql).toContain("project_folder_template");
    expect(sql).toContain("jsonb");
    expect(sql).toContain("Mail");
    expect(sql).not.toContain("Angebote");
  });
});
