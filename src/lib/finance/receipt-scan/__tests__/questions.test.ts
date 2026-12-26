import { describe, expect, it } from "vitest";
import { buildQuestions, resolveScan, scoreNameMatch, ANSWER_SKIP } from "../questions";
import type { ExtractedReceipt, ScanMatches } from "../types";

function field<T>(value: T | null, confidence: number) {
  return { value, confidence };
}

function confidentExtraction(): ExtractedReceipt {
  return {
    documentKind: field("expense" as const, 0.9),
    vendorName: field("OBI Baumarkt GmbH", 0.95),
    vendorStreet: field("Musterstraße 1", 0.8),
    vendorCity: field("Berlin", 0.8),
    vendorCountry: field("DE", 0.8),
    creditCardLast4: field("4242", 0.7),
    documentNumber: field("R-2026-001", 0.9),
    documentDate: field("2026-07-06", 0.9),
    currencyCode: field("EUR", 1),
    totalGross: field(119, 0.9),
    totalNet: field(100, 0.9),
    vatAmount: field(19, 0.9),
    category: field("material", 0.8),
    notes: null,
  };
}

function matches(overrides: Partial<ScanMatches> = {}): ScanMatches {
  return {
    vendors: [{ id: "v1", label: "OBI Baumarkt GmbH", score: 0.95 }],
    customers: [],
    projects: [{ id: "p1", label: "P-100 – Halle Nord", score: 0 }],
    employees: [{ id: "e1", label: "Muster, Max", score: 0 }],
    costCenters: [{ id: "cc1", label: "CC-01 – Werk Nord", score: 0 }],
    ...overrides,
  };
}

describe("scoreNameMatch", () => {
  it("erkennt exakte Treffer und Rechtsform-Varianten", () => {
    expect(scoreNameMatch("OBI Baumarkt GmbH", "OBI Baumarkt")).toBeGreaterThanOrEqual(0.9);
    expect(scoreNameMatch("obi baumarkt", "OBI Baumarkt GmbH")).toBeGreaterThanOrEqual(0.9);
  });
  it("bewertet unähnliche Namen niedrig", () => {
    expect(scoreNameMatch("OBI Baumarkt", "Hotel Seeblick")).toBeLessThan(0.35);
  });
});

describe("buildQuestions", () => {
  it("stellt bei eindeutigem Lieferanten-Match keine Lieferantenfrage, aber Projekt/Person", () => {
    const questions = buildQuestions(confidentExtraction(), matches(), {});
    const kinds = questions.map((q) => q.kind);
    expect(kinds).not.toContain("party");
    expect(kinds).toContain("project");
    expect(kinds).toContain("cost_center");
    expect(kinds).toContain("employee");
    expect(kinds).not.toContain("confirm_amount");
  });

  it("fragt bei mehrdeutigen Lieferanten nach", () => {
    const questions = buildQuestions(
      confidentExtraction(),
      matches({
        vendors: [
          { id: "v1", label: "OBI Baumarkt GmbH", score: 0.95 },
          { id: "v2", label: "OBI Baumarkt Nord GmbH", score: 0.93 },
        ],
      }),
      {}
    );
    expect(questions.map((q) => q.kind)).toContain("party");
  });

  it("fragt bei unsicherem Betrag nach", () => {
    const extraction = confidentExtraction();
    extraction.totalGross = field(119, 0.4);
    const questions = buildQuestions(extraction, matches(), {});
    expect(questions.map((q) => q.kind)).toContain("confirm_amount");
  });

  it("fragt bei unbekanntem Lieferanten ohne Kandidaten nicht nach", () => {
    const extraction = confidentExtraction();
    extraction.vendorName = field("ORLEN HUNGARY KFT.", 0.9);
    const questions = buildQuestions(extraction, matches({ vendors: [], customers: [] }), {});
    expect(questions.map((q) => q.kind)).not.toContain("party");
  });

  it("beantwortete Fragen erscheinen nicht mehr", () => {
    const answers = { project: ANSWER_SKIP, cost_center: ANSWER_SKIP, employee: ANSWER_SKIP };
    const questions = buildQuestions(confidentExtraction(), matches(), answers);
    expect(questions).toHaveLength(0);
  });
});

describe("resolveScan", () => {
  it("löst nach vollständigen Antworten auf (Auto-Lieferant + Projekt + Person)", () => {
    const { resolved, openQuestions } = resolveScan(confidentExtraction(), matches(), {
      project: "p1",
      cost_center: ANSWER_SKIP,
      employee: "e1",
    });
    expect(openQuestions).toHaveLength(0);
    expect(resolved).not.toBeNull();
    expect(resolved?.vendorId).toBe("v1");
    expect(resolved?.projectId).toBe("p1");
    expect(resolved?.projectLabel).toBe("P-100 – Halle Nord");
    expect(resolved?.employeeLabel).toBe("Muster, Max");
    expect(resolved?.totalGross).toBe(119);
    expect(resolved?.documentDate).toBe("2026-07-06");
  });

  it("übernimmt Freitext-Betrag aus der Antwort", () => {
    const extraction = confidentExtraction();
    extraction.totalGross = field(null, 0);
    const { resolved } = resolveScan(extraction, matches(), {
      project: ANSWER_SKIP,
      cost_center: ANSWER_SKIP,
      employee: ANSWER_SKIP,
      confirm_amount: "text:127,50",
    });
    expect(resolved?.totalGross).toBe(127.5);
  });

  it("öffnet die Betragsfrage bei unbrauchbarer Antwort erneut", () => {
    const extraction = confidentExtraction();
    extraction.totalGross = field(null, 0);
    const { resolved, openQuestions } = resolveScan(extraction, matches(), {
      project: ANSWER_SKIP,
      cost_center: ANSWER_SKIP,
      employee: ANSWER_SKIP,
      confirm_amount: "text:quatsch",
    });
    expect(resolved).toBeNull();
    expect(openQuestions.map((q) => q.kind)).toContain("confirm_amount");
  });

  it("Skip lässt Projekt/Person/Kostenstelle leer", () => {
    const { resolved } = resolveScan(confidentExtraction(), matches(), {
      project: ANSWER_SKIP,
      cost_center: ANSWER_SKIP,
      employee: ANSWER_SKIP,
    });
    expect(resolved?.projectId).toBeNull();
    expect(resolved?.costCenterId).toBeNull();
    expect(resolved?.employeeId).toBeNull();
  });
});
