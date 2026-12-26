import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  join(process.cwd(), "database/migrations/20260907120400_tenant_task_tags_and_file_links.sql"),
  "utf8",
);

function policy(name: string): string {
  const match = sql.match(new RegExp(`create policy ${name}[\\s\\S]*?;`, "i"));
  return match?.[0] ?? "";
}

describe("tenant_task_file_links RLS", () => {
  it("SELECT folgt der Aufgaben-Mandantengrenze", () => {
    const sel = policy("tenant_task_file_links_select");
    expect(sel).toContain("for select");
    expect(sel).toContain("current_tenant_id()");
    expect(sel).toContain("tenant_tasks");
  });

  it("INSERT/UPDATE/DELETE verlangen Update-Recht auf die Aufgabe", () => {
    for (const name of [
      "tenant_task_file_links_insert",
      "tenant_task_file_links_update",
      "tenant_task_file_links_delete",
    ]) {
      const p = policy(name);
      expect(p.length, name).toBeGreaterThan(0);
      expect(p).toContain("created_by = auth.uid()");
      expect(p).toContain("assignee_user_id = auth.uid()");
      expect(p).toContain("tasks_user_can_assign_others()");
    }
  });

  it("legt partielle Unique-Indexes und den Tags-GIN-Index an", () => {
    expect(sql).toContain("idx_tenant_tasks_tags");
    expect(sql).toContain("uq_tenant_task_file_links_ocis");
    expect(sql).toContain("uq_tenant_task_file_links_project_document");
    expect(sql).toContain("using gin (tags)");
  });
});
