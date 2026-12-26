import { describe, expect, it } from "vitest";
import {
  buildFinanceDocumentListContextActionSpecs,
  buildOfferListContextActionSpecs,
  financeDocumentListIntent,
  financeDocumentListLinkLabel,
} from "../finance-document-list-intent";

describe("financeDocumentListIntent", () => {
  it("sends unfinished offers to the draft editor instead of the open viewer", () => {
    expect(financeDocumentListIntent("offer", "draft")).toBe("edit-draft");
    expect(financeDocumentListIntent("offer", "request")).toBe("edit-draft");
  });

  it("keeps sent and decided offers on the open viewer", () => {
    expect(financeDocumentListIntent("offer", "sent")).toBe("open");
    expect(financeDocumentListIntent("offer", "accepted")).toBe("open");
    expect(financeDocumentListIntent("invoice", "draft")).toBe("open");
  });
});

describe("financeDocumentListLinkLabel", () => {
  it("uses the continue-draft label when the offer number is missing", () => {
    expect(
      financeDocumentListLinkLabel({
        intent: "edit-draft",
        documentNumber: "  ",
        draftLabel: "Weiter bearbeiten",
      }),
    ).toBe("Weiter bearbeiten");
  });

  it("marks a numbered draft so the list shows it is unfinished", () => {
    expect(
      financeDocumentListLinkLabel({
        intent: "edit-draft",
        documentNumber: "Angebot",
        draftLabel: "Entwurf",
      }),
    ).toBe("Angebot · Entwurf");
  });
});

describe("buildOfferListContextActionSpecs", () => {
  it("öffnet Entwürfe nur auf der Editorseite", () => {
    expect(buildOfferListContextActionSpecs("draft")).toEqual([
      { id: "open-page", labelKey: "financeOffers.continueDraft" },
    ]);
  });

  it("bietet bei gesendeten Angeboten Öffnen und Details", () => {
    expect(buildOfferListContextActionSpecs("sent")).toEqual([
      { id: "open-page", labelKey: "projects.list.open" },
      { id: "open-view", labelKey: "common.details", separatorBefore: true },
    ]);
  });
});

describe("buildFinanceDocumentListContextActionSpecs", () => {
  it("gibt Auftrag, Rechnung, Gutschrift und Mahnung Öffnen plus Details", () => {
    for (const kind of ["order", "invoice", "credit_note", "dunning"] as const) {
      expect(buildFinanceDocumentListContextActionSpecs(kind, "draft")).toEqual([
        { id: "open-page", labelKey: "projects.list.open" },
        { id: "open-view", labelKey: "common.details", separatorBefore: true },
      ]);
    }
  });
});
