import { describe, expect, it } from "vitest";
import {
  hideSensitiveSiteDocuments,
  isSensitiveSiteDocumentName,
  pathContainsSensitiveSiteDocument,
} from "@/lib/files/site-document-guard";

describe("isSensitiveSiteDocumentName", () => {
  it("erkennt Angebote, Rechnungen und nahe Verwandte", () => {
    expect(isSensitiveSiteDocumentName("Angebote")).toBe(true);
    expect(isSensitiveSiteDocumentName("Rechnung-12.pdf")).toBe(true);
    expect(isSensitiveSiteDocumentName("Verträge")).toBe(true);
    expect(isSensitiveSiteDocumentName("Nachträge 2026")).toBe(true);
    expect(isSensitiveSiteDocumentName("Mail")).toBe(true);
  });

  it("lässt Baustellenordner stehen", () => {
    expect(isSensitiveSiteDocumentName("Pläne")).toBe(false);
    expect(isSensitiveSiteDocumentName("Fotos")).toBe(false);
    expect(isSensitiveSiteDocumentName("Protokolle")).toBe(false);
    expect(isSensitiveSiteDocumentName("Aufmaß")).toBe(false);
    expect(isSensitiveSiteDocumentName("Abnahme")).toBe(false);
  });
});

describe("pathContainsSensitiveSiteDocument", () => {
  it("trifft jeden Abschnitt, nicht nur den letzten", () => {
    expect(pathContainsSensitiveSiteDocument("Projekte/Nord/Angebote/Entwurf.pdf")).toBe(true);
    expect(pathContainsSensitiveSiteDocument("Projekte/Nord/Pläne/EG.pdf")).toBe(false);
  });
});

describe("hideSensitiveSiteDocuments", () => {
  it("filtert nur die kaufmännischen Namen", () => {
    expect(
      hideSensitiveSiteDocuments([
        { name: "Pläne" },
        { name: "Angebote" },
        { name: "Rechnungen" },
        { name: "Fotos" },
      ]).map((entry) => entry.name),
    ).toEqual(["Pläne", "Fotos"]);
  });
});
