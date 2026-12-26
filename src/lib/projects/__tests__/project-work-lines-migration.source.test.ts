/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  join(process.cwd(), "database/migrations/20260915140000_project_work_lines.sql"),
  "utf8",
);

describe("project_work_lines migration", () => {
  it("legt Snapshot-Tabelle ohne Preise an", () => {
    expect(sql).toContain("CREATE TABLE IF NOT EXISTS public.project_work_lines");
    expect(sql).toContain("is_visible_to_crew");
    expect(sql).toContain("source_offer_item_id");
    const tableBlock = sql.slice(
      sql.indexOf("CREATE TABLE IF NOT EXISTS public.project_work_lines"),
      sql.indexOf("CREATE UNIQUE INDEX"),
    );
    expect(tableBlock).not.toMatch(/unit_price_minor|total_net_minor/);
  });

  it("importiert über SECURITY DEFINER und verknüpft beim Angebots-Link", () => {
    expect(sql).toContain("projects_import_offer_work_lines");
    expect(sql).toContain("PERFORM public.projects_import_offer_work_lines(p_project_id)");
  });

  it("hängt die Buchungs-FK an Segmente und Planung", () => {
    expect(sql).toContain("hr_core_work_session_segments");
    expect(sql).toContain("planning_entries");
    expect(sql).toContain("p_project_work_line_id");
    expect(sql).toContain("project_work_line_assert_bookable");
    expect(sql).toContain("pe.project_work_line_id");
  });
});
