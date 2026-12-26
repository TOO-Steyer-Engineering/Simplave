import { describe, expect, it } from "vitest";

import { dunningDraftsForCustomer } from "../dunning-drafts-for-customer";
import type { AiDraftView } from "@/components/ai/ai-draft-view";

function draft(partial: Partial<AiDraftView> & Pick<AiDraftView, "id" | "entityId">): AiDraftView {
  return {
    scope: "dunning",
    output: "Text",
    status: "pending",
    model: "qwen2.5:3b",
    createdAt: "2026-09-19T10:00:00.000Z",
    entityLabel: partial.entityLabel ?? "Kunde",
    dunningLevel: 1,
    ...partial,
  };
}

describe("dunningDraftsForCustomer", () => {
  const hamburg = draft({
    id: "d-hh",
    entityId: "cust-hh",
    entityLabel: "Stadtwerke Hamburg AG",
  });
  const lzn = draft({
    id: "d-lzn",
    entityId: "cust-lzn",
    entityLabel: "Logistikzentrum Nord GmbH & Co. KG",
  });
  const schmidt = draft({
    id: "d-sp",
    entityId: "cust-sp",
    entityLabel: "Schmidt & Partner Architekten",
  });

  it("zeigt nur Entwürfe des gewählten Kunden", () => {
    expect(dunningDraftsForCustomer([hamburg, lzn, schmidt], "cust-hh")).toEqual([hamburg]);
  });

  it("blendet Entwürfe anderer Kunden aus, auch wenn sie neuer oder freigegeben sind", () => {
    const approvedOther = draft({
      id: "d-sp-ok",
      entityId: "cust-sp",
      status: "approved",
      entityLabel: "Schmidt & Partner Architekten",
    });
    expect(dunningDraftsForCustomer([lzn, approvedOther], "cust-hh")).toEqual([]);
  });

  it("liefert nichts, solange kein Kunde gewählt ist", () => {
    expect(dunningDraftsForCustomer([hamburg, lzn], "")).toEqual([]);
  });
});
