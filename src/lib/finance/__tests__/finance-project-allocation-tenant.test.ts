import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  parseOptionalProjectIdFromForm,
  resolveOptionalProjectIdForTenant,
} from "@/lib/finance/finance-project-allocation-tenant";

describe("finance-project-allocation-tenant", () => {
  it("parseOptionalProjectIdFromForm maps empty to null", () => {
    expect(parseOptionalProjectIdFromForm("")).toBeNull();
    expect(parseOptionalProjectIdFromForm("   ")).toBeNull();
    expect(parseOptionalProjectIdFromForm(null)).toBeNull();
  });

  it("parseOptionalProjectIdFromForm preserves non-empty ids", () => {
    expect(parseOptionalProjectIdFromForm("550e8400-e29b-41d4-a716-446655440000")).toBe(
      "550e8400-e29b-41d4-a716-446655440000"
    );
  });

  it("resolveOptionalProjectIdForTenant accepts null without DB (PLCA1 P3 — no heuristic fill)", async () => {
    const from = vi.fn();
    const client = { from } as unknown as SupabaseClient;
    await expect(resolveOptionalProjectIdForTenant(client, "t1", null)).resolves.toEqual({
      ok: true,
      projectId: null,
    });
    expect(from).not.toHaveBeenCalled();
  });

  it("resolveOptionalProjectIdForTenant rejects unknown project id for tenant", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
    const client = {
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle,
            })),
          })),
        })),
      })),
    } as unknown as SupabaseClient;
    const pid = "550e8400-e29b-41d4-a716-446655440000";
    await expect(resolveOptionalProjectIdForTenant(client, "t1", pid)).resolves.toEqual({
      ok: false,
      reason: "invalid_project",
    });
  });

  it("resolveOptionalProjectIdForTenant accepts id present for tenant", async () => {
    const pid = "550e8400-e29b-41d4-a716-446655440000";
    const maybeSingle = vi.fn().mockResolvedValue({ data: { id: pid }, error: null });
    const client = {
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle,
            })),
          })),
        })),
      })),
    } as unknown as SupabaseClient;
    await expect(resolveOptionalProjectIdForTenant(client, "t1", pid)).resolves.toEqual({
      ok: true,
      projectId: pid,
    });
  });
});
