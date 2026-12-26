import { describe, expect, it } from "vitest";

import {
  buildFolderKey,
  caseFolderPath,
  FILES_CASES_ROOT,
  FILES_CASES_SPACE_ID,
  filesCaseHref,
  hideReservedCompanyEntries,
  isReservedCompanyPath,
  parseEntityKind,
  resolvePrimaryEntity,
  sanitizeFolderKey,
} from "../cases-space";

describe("isReservedCompanyPath", () => {
  it("erkennt die Wurzel und alles darunter", () => {
    expect(isReservedCompanyPath("ERP")).toBe(true);
    expect(isReservedCompanyPath("ERP/order/A-1042")).toBe(true);
    expect(isReservedCompanyPath("/ERP/")).toBe(true);
  });

  it("laesst andere Pfade durch", () => {
    expect(isReservedCompanyPath("")).toBe(false);
    expect(isReservedCompanyPath("Projekte")).toBe(false);
    expect(isReservedCompanyPath("ERPs")).toBe(false);
    expect(isReservedCompanyPath("Archiv/ERP")).toBe(false);
  });
});

describe("hideReservedCompanyEntries", () => {
  const entries = [{ name: "Projekte" }, { name: FILES_CASES_ROOT }, { name: "Notiz.txt" }];

  it("filtert ERP nur in der Unternehmenswurzel", () => {
    expect(hideReservedCompanyEntries("", entries).map((entry) => entry.name)).toEqual([
      "Projekte",
      "Notiz.txt",
    ]);
  });

  it("laesst ERP in einem Unterordner stehen", () => {
    expect(hideReservedCompanyEntries("Archiv", entries)).toEqual(entries);
  });
});

describe("buildFolderKey", () => {
  it("bereinigt die Belegnummer", () => {
    expect(sanitizeFolderKey("A-1042")).toBe("A-1042");
    expect(sanitizeFolderKey("Rechnung 12/26")).toBe("Rechnung-12-26");
    expect(sanitizeFolderKey("***")).toBe("vorgang");
  });

  it("haengt bei Kollision die ersten 8 Zeichen der Id an", () => {
    expect(buildFolderKey("A-1042", "aabbccdd-eeee-ffff-0000-111111111111")).toBe("A-1042");
    expect(buildFolderKey("A-1042", "aabbccdd-eeee-ffff-0000-111111111111", true)).toBe(
      "A-1042-aabbccdd",
    );
  });
});

describe("caseFolderPath", () => {
  it("baut ERP/kind/key", () => {
    expect(caseFolderPath("order", "A-1042")).toBe("ERP/order/A-1042");
  });
});

describe("parseEntityKind", () => {
  it("nimmt nur die vier v1-Arten", () => {
    expect(parseEntityKind("order")).toBe("order");
    expect(parseEntityKind("project")).toBeNull();
    expect(parseEntityKind("")).toBeNull();
  });
});

describe("resolvePrimaryEntity", () => {
  it("legt einen Beleg mit Auftrag in den Auftragsordner", () => {
    expect(
      resolvePrimaryEntity("expense_receipt", "beleg-1", { orderId: "auftrag-9" }),
    ).toEqual({ kind: "order", entityId: "auftrag-9" });
  });

  it("laesst einen Beleg ohne Auftrag eigen", () => {
    expect(resolvePrimaryEntity("expense_receipt", "beleg-1", { orderId: null })).toEqual({
      kind: "expense_receipt",
      entityId: "beleg-1",
    });
  });

  it("laesst Rechnung und Angebot unveraendert", () => {
    expect(resolvePrimaryEntity("invoice", "inv-1", { orderId: "auftrag-9" })).toEqual({
      kind: "invoice",
      entityId: "inv-1",
    });
  });
});

describe("filesCaseHref", () => {
  it("traegt nur space, kind und id", () => {
    expect(filesCaseHref("order", "abc")).toBe(
      `/dashboard/files?space=${FILES_CASES_SPACE_ID}&kind=order&id=abc`,
    );
  });
});
