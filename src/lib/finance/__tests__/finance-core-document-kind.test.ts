import { describe, expect, it } from "vitest";
import { financeCoreDocumentCreateHref } from "../finance-core-document-kind";

describe("financeCoreDocumentCreateHref", () => {
  it("blendet Neu-anlegen im Bestell-Detail aus", () => {
    expect(financeCoreDocumentCreateHref("order")).toBeNull();
  });

  it("lässt Create-Links für andere Belege", () => {
    expect(financeCoreDocumentCreateHref("invoice")).toContain("invoice");
  });
});
