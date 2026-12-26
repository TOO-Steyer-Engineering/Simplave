import { describe, expect, it } from "vitest";
import { deriveLegacyDunningClaimFromNotices } from "@/lib/finance/dunning-receivables-bridge-read";

describe("deriveLegacyDunningClaimFromNotices", () => {
  it("returns mapped_no_notice when no notices", () => {
    expect(deriveLegacyDunningClaimFromNotices([])).toEqual({ kind: "mapped_no_notice" });
  });

  it("prefers sent over draft", () => {
    expect(
      deriveLegacyDunningClaimFromNotices([
        { id: "d1", status: "draft" },
        { id: "s1", status: "sent" },
      ])
    ).toEqual({ kind: "sent", noticeId: "s1" });
  });

  it("returns draft when only draft exists", () => {
    expect(deriveLegacyDunningClaimFromNotices([{ id: "d1", status: "draft" }])).toEqual({
      kind: "draft",
      noticeId: "d1",
    });
  });

  it("returns only_closed for paid when no active notices", () => {
    expect(deriveLegacyDunningClaimFromNotices([{ id: "p1", status: "paid" }])).toEqual({
      kind: "only_closed",
      lastStatus: "paid",
    });
  });

  it("returns only_closed for void when no active notices", () => {
    expect(deriveLegacyDunningClaimFromNotices([{ id: "v1", status: "void" }])).toEqual({
      kind: "only_closed",
      lastStatus: "void",
    });
  });
});
