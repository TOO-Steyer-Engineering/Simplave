import { describe, expect, it } from "vitest";
import { hubEmbedSearchParams } from "../hub-embed-search-params";

describe("hubEmbedSearchParams", () => {
  it("entfernt Hub-tab und behält andere Keys", async () => {
    const next = await hubEmbedSearchParams(
      Promise.resolve({ tab: "offers", create: "1", ok: "saved" }),
    );
    expect(next.tab).toBeUndefined();
    expect(next.create).toBe("1");
    expect(next.ok).toBe("saved");
  });

  it("setzt Overrides", async () => {
    const next = await hubEmbedSearchParams(Promise.resolve({ tab: "assets", ok: "x" }), {
      tab: "assets",
    });
    expect(next.tab).toBe("assets");
    expect(next.ok).toBe("x");
  });
});
