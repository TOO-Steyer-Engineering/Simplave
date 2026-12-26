import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  join(process.cwd(), "database/migrations/20260907140001_session_policy_jsonb_concat.sql"),
  "utf8",
);

describe("session policy jsonb concat", () => {
  it("concateniert Policy-JSON als jsonb, nicht als json", () => {
    expect(sql).toContain("create or replace function public.touch_session_activity");
    expect(sql).toContain("create or replace function public.get_my_session_policy");
    expect(sql).toMatch(/v_eval::jsonb\s*\|\|\s*v_policy::jsonb/);
    expect(sql).toMatch(/v_policy::jsonb\s*\|\|\s*v_eval::jsonb/);
    expect(sql).toContain("jsonb_build_object");
    expect(sql).not.toMatch(/return v_eval \|\| v_policy;/);
    expect(sql).not.toMatch(/v_policy \|\| v_eval \|\| json_build_object/);
  });
});
