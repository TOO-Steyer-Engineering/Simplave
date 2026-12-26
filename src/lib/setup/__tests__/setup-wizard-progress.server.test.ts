import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { SupabaseClient } from "@supabase/supabase-js";
import { saveSetupWizardProgress } from "../setup-wizard-progress.server";

describe("saveSetupWizardProgress", () => {
  it("returns ok: false when upsert fails", async () => {
    const supabase = {
      from: () => ({
        upsert: async () => ({ error: { message: "db error" } }),
      }),
    } as unknown as SupabaseClient;

    const result = await saveSetupWizardProgress(supabase, "tenant-1", {
      completedTaskIds: [],
      skippedTaskIds: [],
    });

    expect(result).toEqual({ ok: false });
  });

  it("returns ok: true when upsert succeeds", async () => {
    const supabase = {
      from: () => ({
        upsert: async () => ({ error: null }),
      }),
    } as unknown as SupabaseClient;

    const result = await saveSetupWizardProgress(supabase, "tenant-1", {
      completedTaskIds: ["task_locale"],
      skippedTaskIds: [],
    });

    expect(result).toEqual({ ok: true });
  });
});
