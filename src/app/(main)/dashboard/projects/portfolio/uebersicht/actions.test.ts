import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const select = vi.fn();
  const eq = vi.fn(() => ({ select }));
  const update = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ update }));
  const supabase = { from };
  return {
    createClient: vi.fn(async () => supabase),
    eq,
    from,
    hasPermission: vi.fn(),
    revalidatePath: vi.fn(),
    select,
    update,
  };
});

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/database/server", () => ({ createClient: mocks.createClient }));
vi.mock("@/lib/permissions/requirePermission", () => ({
  hasPermission: mocks.hasPermission,
}));

import { updateProjectPlanDates } from "./actions";
import { validatePlanDateRange } from "@/lib/projects/plan-date-range";

describe("validatePlanDateRange", () => {
  it("nimmt einen gültigen Zeitraum an", () => {
    expect(validatePlanDateRange("2026-01-01", "2026-06-30")).toBeNull();
  });

  it("nimmt einen eintägigen Zeitraum an", () => {
    expect(validatePlanDateRange("2026-01-01", "2026-01-01")).toBeNull();
  });

  it("weist ein Ende vor dem Start zurück", () => {
    expect(validatePlanDateRange("2026-06-30", "2026-01-01")).toBe("END_BEFORE_START");
  });

  it("weist ungültige Datumsangaben zurück", () => {
    expect(validatePlanDateRange("2026-02-30", "2026-06-30")).toBe("INVALID_DATE");
    expect(validatePlanDateRange("2026-01-01", "irgendwas")).toBe("INVALID_DATE");
  });
});

describe("updateProjectPlanDates", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.hasPermission.mockResolvedValue(true);
    mocks.select.mockResolvedValue({ data: [{ id: "project-1" }], error: null });
  });

  it("weist fehlende Berechtigung zurück, ohne die Datenbank zu berühren", async () => {
    mocks.hasPermission.mockResolvedValue(false);

    const result = await updateProjectPlanDates({
      id: "project-1",
      start: "2026-01-01",
      end: "2026-06-30",
    });

    expect(result).toEqual({ ok: false, error: "FORBIDDEN" });
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("meldet NOT_FOUND, wenn das Update keine Zeile trifft (RLS/fremder Mandant)", async () => {
    mocks.select.mockResolvedValue({ data: [], error: null });

    const result = await updateProjectPlanDates({
      id: "project-fremd",
      start: "2026-01-01",
      end: "2026-06-30",
    });

    expect(result).toEqual({ ok: false, error: "NOT_FOUND" });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("meldet UPDATE_FAILED bei einem Datenbankfehler, ohne die Rohmeldung preiszugeben", async () => {
    mocks.select.mockResolvedValue({
      data: null,
      error: { message: "new row violates check constraint projects_plan_dates_order_chk" },
    });
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await updateProjectPlanDates({
      id: "project-1",
      start: "2026-01-01",
      end: "2026-06-30",
    });

    expect(result).toEqual({ ok: false, error: "UPDATE_FAILED" });
    expect(consoleErrorSpy).toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
  });

  it("meldet Erfolg und lädt die betroffenen Pfade neu, wenn eine Zeile getroffen wurde", async () => {
    const result = await updateProjectPlanDates({
      id: "project-1",
      start: "2026-01-01",
      end: "2026-06-30",
    });

    expect(result).toEqual({ ok: true });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard/projects/portfolio/uebersicht");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard/projects/project-1");
  });

  it("prüft die Eingabe, bevor die Datenbank angefasst wird", async () => {
    const result = await updateProjectPlanDates({
      id: "project-1",
      start: "2026-06-30",
      end: "2026-01-01",
    });

    expect(result).toEqual({ ok: false, error: "END_BEFORE_START" });
    expect(mocks.from).not.toHaveBeenCalled();
  });
});
