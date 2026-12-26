import { beforeEach, describe, expect, it, vi } from "vitest";

const hasAnyPermission = vi.fn();
const hasPermission = vi.fn();
vi.mock("@/lib/permissions/permission-checks", () => ({
  hasAnyPermission: (...args: unknown[]) => hasAnyPermission(...args),
  hasPermission: (...args: unknown[]) => hasPermission(...args),
}));

const rpc = vi.fn();
const createClient = vi.fn(async () => ({ rpc }));
vi.mock("@/lib/database/server", () => ({
  createClient: () => createClient(),
}));

describe("runGlobalSearch", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    createClient.mockResolvedValue({ rpc });
    hasPermission.mockResolvedValue(false);
  });

  it("kurze Query → leere Gruppen ohne RPC", async () => {
    const { runGlobalSearch } = await import("../global-search.server");
    hasAnyPermission.mockResolvedValue(true);
    const supabase = await createClient();
    const res = await runGlobalSearch(supabase as never, "a");
    expect(res.ok).toBe(true);
    expect(res.groups).toEqual([]);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("ohne Finance-Recht keine Finance-Kinds in RPC", async () => {
    const { runGlobalSearch } = await import("../global-search.server");
    hasAnyPermission.mockImplementation(async (_sb: unknown, keys: string[]) =>
      keys.some((k) => k.startsWith("projects.")),
    );
    rpc.mockResolvedValue({
      data: [
        {
          entity_kind: "project",
          entity_id: "p1",
          title: "Alpha",
          subtitle: "A-1",
          href: "/dashboard/projects/p1",
          rank: 0.9,
        },
      ],
      error: null,
    });
    const supabase = await createClient();
    const res = await runGlobalSearch(supabase as never, "al");
    const rpcArgs = rpc.mock.calls[0]?.[1] as { p_kinds: string[] };
    expect(rpcArgs.p_kinds).toEqual(
      expect.arrayContaining(["project", "task", "site_log"]),
    );
    expect(rpcArgs.p_kinds).not.toContain("offer");
    expect(rpcArgs.p_kinds).not.toContain("invoice");
    expect(res.groups).toHaveLength(1);
    expect(res.groups[0].kind).toBe("project");
    expect(res.ok).toBe(true);
  });

  it("mit CRM-Recht werden lead/opportunity in RPC-Kinds", async () => {
    const { runGlobalSearch } = await import("../global-search.server");
    hasAnyPermission.mockImplementation(async (_sb: unknown, keys: string[]) =>
      keys.some((k) => k.startsWith("crm.")),
    );
    rpc.mockResolvedValue({
      data: [
        {
          entity_kind: "lead",
          entity_id: "l1",
          title: "Lead One",
          subtitle: null,
          href: "/dashboard/crm/leads/l1",
          rank: 0.8,
        },
      ],
      error: null,
    });
    const supabase = await createClient();
    const res = await runGlobalSearch(supabase as never, "le");
    expect(rpc).toHaveBeenCalledWith(
      "global_search_documents",
      expect.objectContaining({
        p_kinds: expect.arrayContaining(["lead", "opportunity"]),
      }),
    );
    expect(res.groups.some((g) => g.kind === "lead")).toBe(true);
    expect(res.ok).toBe(true);
  });

  it("RPC-Fehler → ok: false und leere Gruppen", async () => {
    const { runGlobalSearch } = await import("../global-search.server");
    hasAnyPermission.mockResolvedValue(true);
    rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
    const supabase = await createClient();
    const res = await runGlobalSearch(supabase as never, "test");
    expect(res.ok).toBe(false);
    expect(res.groups).toEqual([]);
  });

  it("ohne projectId keine file-Kinds und p_project_id null", async () => {
    const { runGlobalSearch } = await import("../global-search.server");
    hasAnyPermission.mockResolvedValue(true);
    rpc.mockResolvedValue({ data: [], error: null });
    const supabase = await createClient();
    await runGlobalSearch(supabase as never, "ab");
    const args = rpc.mock.calls[0]?.[1] as { p_kinds: string[]; p_project_id: string | null };
    expect(args.p_kinds).not.toContain("file");
    expect(args.p_kinds).not.toContain("wiki_note");
    expect(args.p_project_id ?? null).toBeNull();
  });

  it("fremde projectId → leer ohne Treffer-RPC", async () => {
    const { runGlobalSearch } = await import("../global-search.server");
    hasAnyPermission.mockResolvedValue(true);
    const from = vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null }),
    }));
    const supabase = { rpc, from };
    const res = await runGlobalSearch(
      supabase as never,
      "ab",
      undefined,
      "11111111-1111-4111-8111-111111111111",
    );
    expect(res).toEqual({ ok: true, groups: [] });
    expect(rpc).not.toHaveBeenCalled();
  });
});
