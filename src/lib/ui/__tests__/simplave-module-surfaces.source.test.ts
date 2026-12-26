import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { simplaveSoftRadiusHits } from "./simplave-surface-scan";

const SRC = fileURLToPath(new URL("../../..", import.meta.url));

function hitsUnder(rel: string, exclude = (file: string) => false) {
  return simplaveSoftRadiusHits(`${SRC}/${rel}`).filter((hit) => !exclude(hit.file));
}

describe("Simplave module surfaces", () => {
  it("hält Zeiterfassung ohne Soft-Radius", () => {
    expect(hitsUnder("app/(main)/dashboard/self-service/timetracking")).toEqual([]);
  });

  it("hält Finanzen ohne Soft-Radius (ohne Vertrieb)", () => {
    expect(hitsUnder("app/(main)/dashboard/finance", (file) => file.includes("/sales/"))).toEqual([]);
  });

  it("hält Personal ohne Soft-Radius", () => {
    expect(hitsUnder("app/(main)/dashboard/hr")).toEqual([]);
  });

  it("hält Lager ohne Soft-Radius", () => {
    expect(hitsUnder("app/(main)/dashboard/inventory")).toEqual([]);
  });

  it("hält Einsatz ohne Soft-Radius", () => {
    expect(hitsUnder("app/(main)/dashboard/planning")).toEqual([]);
  });

  it("hält Akquise ohne Soft-Radius", () => {
    expect([
      ...hitsUnder("app/(main)/dashboard/finance/sales"),
      ...hitsUnder("app/(main)/dashboard/crm"),
    ]).toEqual([]);
  });

  it("hält Einstellungen ohne Soft-Radius", () => {
    expect(hitsUnder("app/(main)/settings")).toEqual([]);
  });
});
