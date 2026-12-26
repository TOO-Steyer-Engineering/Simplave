import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = [
  readFileSync(join(process.cwd(), "database/migrations/20260907100000_work_collections.sql"), "utf8"),
  readFileSync(
    join(process.cwd(), "database/migrations/20260907130000_work_collections_select_insert_returning.sql"),
    "utf8",
  ),
].join("\n");

function policy(name: string): string {
  const matches = [...sql.matchAll(new RegExp(`create policy ${name}[\\s\\S]*?;`, "gi"))];
  return matches.at(-1)?.[0] ?? "";
}

describe("work_collections DELETE-Policy", () => {
  it("erlaubt dem Eigentümer das Rollback nach fehlgeschlagenem Projekt-Insert", () => {
    const del = policy("work_collections_delete");
    expect(del).toContain("for delete");
    expect(del).toContain("has_permission('collections.manage')");
    expect(del).toContain("created_by = auth.uid()");
  });
});

describe("work_collections SELECT-Policy", () => {
  it("erlaubt INSERT RETURNING über created_by, ohne die Zeile per can_access nachzuschlagen", () => {
    const sel = policy("work_collections_select");
    expect(sel).toContain("for select");
    expect(sel).toContain("created_by = auth.uid()");
    expect(sel).toContain("can_access_work_collection(id, false)");
  });
});
