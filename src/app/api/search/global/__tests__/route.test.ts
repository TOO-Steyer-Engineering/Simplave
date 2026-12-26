import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const runGlobalSearch = vi.fn();
const listGlobalSearchSuggestions = vi.fn();
vi.mock("@/lib/search/global-search.server", () => ({
  runGlobalSearch: (...a: unknown[]) => runGlobalSearch(...a),
  listGlobalSearchSuggestions: (...a: unknown[]) => listGlobalSearchSuggestions(...a),
}));

const createClient = vi.fn();
vi.mock("@/lib/database/server", () => ({
  createClient: () => createClient(),
}));

describe("GET /api/search/global", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createClient.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) },
    });
  });

  it("ohne Session → 401", async () => {
    createClient.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: null } }) },
    });
    const { GET } = await import("../route");
    const res = await GET(new NextRequest("https://app.test/api/search/global?q=al"));
    expect(res.status).toBe(401);
    expect(runGlobalSearch).not.toHaveBeenCalled();
  });

  it("sucht mit Query und optionalen kinds", async () => {
    runGlobalSearch.mockResolvedValue({
      ok: true,
      groups: [
        {
          kind: "project",
          items: [
            {
              entityId: "p1",
              title: "Alpha",
              subtitle: null,
              href: "/dashboard/projects/p1",
            },
          ],
        },
      ],
    });
    const { GET } = await import("../route");
    const res = await GET(
      new NextRequest("https://app.test/api/search/global?q=al&kinds=project,offer"),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.groups).toHaveLength(1);
    expect(runGlobalSearch).toHaveBeenCalledWith(
      expect.anything(),
      "al",
      ["project", "offer"],
      null,
    );
  });

  it("reicht eine gültige projectId als Projekt-Scope weiter", async () => {
    vi.mocked(runGlobalSearch).mockResolvedValue({ ok: true, groups: [] });
    const { GET } = await import("../route");
    const res = await GET(
      new NextRequest(
        "https://app.test/api/search/global?q=al&projectId=AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEEE",
      ),
    );
    expect(res.status).toBe(200);
    const lastCall = runGlobalSearch.mock.calls.at(-1) ?? [];
    expect(lastCall[1]).toBe("al");
    expect(lastCall[3]).toBe("aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee");
  });
});
