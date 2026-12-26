import { describe, expect, it } from "vitest";

import {
  sanitizeFileSuggestProposal,
  shouldAutoApplyFileSuggest,
} from "../file-suggest";

const catalog = {
  folders: [
    { id: "11111111-1111-4111-8111-111111111111", name: "Projekte", role: "custom" },
    { id: "22222222-2222-4222-8222-222222222222", name: "Papierkorb", role: "trash" },
  ],
  tagNames: ["Dringend", "Angebot"],
  linkTargets: [
    { entityType: "customer", entityId: "33333333-3333-4333-8333-333333333333", label: "G2A" },
  ],
};

describe("sanitizeFileSuggestProposal", () => {
  it("verwirft fremde folderId und unbekannte Tags", () => {
    const out = sanitizeFileSuggestProposal(
      {
        folderId: "99999999-9999-4999-8999-999999999999",
        tagNames: ["Dringend", "erfunden"],
        entityLinks: [
          { entityType: "customer", entityId: "33333333-3333-4333-8333-333333333333", confidence: 0.95 },
          { entityType: "customer", entityId: "00000000-0000-4000-8000-000000000000", confidence: 0.99 },
        ],
        confidence: 1.4,
        reason: "passt",
      },
      catalog,
    );
    expect(out.folderId).toBeNull();
    expect(out.tagNames).toEqual(["Dringend"]);
    expect(out.entityLinks).toEqual([
      { entityType: "customer", entityId: "33333333-3333-4333-8333-333333333333", confidence: 0.95 },
    ]);
    expect(out.confidence).toBe(1);
  });
});

describe("shouldAutoApplyFileSuggest", () => {
  it("legt ab ab 0,90 wenn der Ordner nicht trash/spam/drafts ist", () => {
    const proposal = {
      folderId: catalog.folders[0].id,
      tagNames: [],
      entityLinks: [],
      confidence: 0.9,
      reason: "x",
    };
    expect(shouldAutoApplyFileSuggest(proposal, 0.9, "custom")).toBe(true);
    expect(shouldAutoApplyFileSuggest({ ...proposal, confidence: 0.89 }, 0.9, "custom")).toBe(false);
    expect(shouldAutoApplyFileSuggest(proposal, 0.9, "trash")).toBe(false);
  });
});
