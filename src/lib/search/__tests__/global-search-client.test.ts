import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("global-search-client", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fetchGlobalSearch ruft stabile API-URL mit Query und kinds", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({ ok: true, groups: [] }, { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const { fetchGlobalSearch } = await import("../global-search-client");
    const res = await fetchGlobalSearch("al", ["project"]);

    expect(res).toEqual({ ok: true, groups: [] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = (fetchMock.mock.calls as unknown as Array<
      [RequestInfo | URL, RequestInit?]
    >)[0]!;
    expect(String(url)).toContain("/api/search/global?");
    expect(String(url)).toContain("q=al");
    expect(String(url)).toContain("kinds=project");
    expect(init).toMatchObject({ method: "GET", credentials: "same-origin" });
  });

  it("fetchGlobalSearchSuggestions ruft /api/search/suggestions", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        ok: true,
        groups: [
          {
            kind: "project",
            items: [
              {
                entityId: "p0",
                title: "Vorschlag",
                subtitle: null,
                href: "/dashboard/projects/p0",
              },
            ],
          },
        ],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const { fetchGlobalSearchSuggestions } = await import("../global-search-client");
    const res = await fetchGlobalSearchSuggestions();

    expect(res.ok).toBe(true);
    expect(res.groups).toHaveLength(1);
    const [url] = (fetchMock.mock.calls as unknown as Array<[RequestInfo | URL]>)[0]!;
    expect(String(url)).toContain("/api/search/suggestions");
  });

  it("HTTP-Fehler → ok: false", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ ok: false, groups: [] }, { status: 500 })),
    );
    const { fetchGlobalSearch } = await import("../global-search-client");
    const res = await fetchGlobalSearch("test");
    expect(res).toEqual({ ok: false, groups: [] });
  });
});
