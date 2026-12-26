import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const single = vi.fn();
  const maybeSingle = vi.fn();
  const select = vi.fn(() => ({ eq: vi.fn(() => ({ maybeSingle })), single }));
  const insert = vi.fn(() => ({ select }));
  const eq = vi.fn(() => ({ maybeSingle }));
  const from = vi.fn((table: string) => {
    if (table === "projects") return { select: vi.fn(() => ({ eq })) };
    return { insert };
  });
  return {
    createClient: vi.fn(async () => ({ from })),
    eq,
    from,
    hasAnyPermission: vi.fn(),
    insert,
    maybeSingle,
    revalidatePath: vi.fn(),
    resolveEffectiveTenantId: vi.fn(),
    select,
    single,
  };
});

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/database/server", () => ({ createClient: mocks.createClient }));
vi.mock("@/lib/permissions/requirePermission", () => ({
  hasAnyPermission: mocks.hasAnyPermission,
}));
vi.mock("@/lib/server/request-context", () => ({
  resolveEffectiveTenantId: mocks.resolveEffectiveTenantId,
}));

import { createProjectMilestone } from "../milestone-actions";

describe("createProjectMilestone", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.hasAnyPermission.mockResolvedValue(true);
    mocks.resolveEffectiveTenantId.mockResolvedValue("tenant-1");
    mocks.maybeSingle.mockResolvedValue({ data: { id: "project-1" }, error: null });
    mocks.single.mockResolvedValue({ data: { id: "ms-1" }, error: null });
  });

  it("weist fehlende Berechtigung zurück, ohne die Datenbank zu berühren", async () => {
    mocks.hasAnyPermission.mockResolvedValue(false);

    const result = await createProjectMilestone({
      projectId: "project-1",
      title: "Abnahme",
      dueDate: "2026-09-30",
    });

    expect(result).toEqual({ ok: false, error: "FORBIDDEN" });
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("prüft die Eingabe, bevor die Datenbank angefasst wird", async () => {
    const result = await createProjectMilestone({
      projectId: "project-1",
      title: "  ",
      dueDate: "2026-09-30",
    });

    expect(result).toEqual({ ok: false, error: "TITLE_REQUIRED" });
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("legt den Meilenstein an und lädt die Projektseite neu", async () => {
    const result = await createProjectMilestone({
      projectId: "project-1",
      title: "Abnahme",
      dueDate: "2026-09-30",
    });

    expect(result).toEqual({ ok: true, id: "ms-1" });
    expect(mocks.insert).toHaveBeenCalledWith({
      tenant_id: "tenant-1",
      project_id: "project-1",
      title: "Abnahme",
      due_date: "2026-09-30",
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard/projects/project-1");
  });
});
