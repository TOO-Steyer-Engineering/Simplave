import { describe, expect, it } from "vitest";

import {
  EMPTY_ONBOARDING_SEQUENCES,
  getSequencePrefixOptionGroups,
  regionsForSequencePrefix,
  SEQUENCE_PREFIX_REGION_ORDER,
} from "./prefix-suggestions";

describe("prefix-suggestions", () => {
  it("liefert für alle Dokumenttypen dieselbe Regional-Reihenfolge", () => {
    const offerRegions = getSequencePrefixOptionGroups("offer").map((group) => group.regionId);
    const orderRegions = getSequencePrefixOptionGroups("order").map((group) => group.regionId);
    const invoiceRegions = getSequencePrefixOptionGroups("invoice").map((group) => group.regionId);

    expect(offerRegions).toEqual(SEQUENCE_PREFIX_REGION_ORDER);
    expect(orderRegions).toEqual(SEQUENCE_PREFIX_REGION_ORDER);
    expect(invoiceRegions).toEqual(SEQUENCE_PREFIX_REGION_ORDER);
  });

  it("gruppiert DACH-Vorschläge für Angebote", () => {
    const groups = getSequencePrefixOptionGroups("offer");
    const dach = groups.find((group) => group.regionId === "dach");
    expect(dach?.options.some((option) => option.prefix === "ANG-")).toBe(true);
    expect(dach?.options.some((option) => option.prefix === "AN-")).toBe(true);
  });

  it("startet mit leeren Sequenzen ohne Vorauswahl", () => {
    expect(EMPTY_ONBOARDING_SEQUENCES).toEqual({
      offer: { prefix: "", includeYear: false },
      order: { prefix: "", includeYear: false },
      invoice: { prefix: "", includeYear: false },
    });
  });

  it("ordnet QUO- nur USA zu", () => {
    expect(regionsForSequencePrefix("offer", "QUO-")).toEqual(["us"]);
  });

  it("ordnet ORD- mehreren Regionen zu", () => {
    expect(regionsForSequencePrefix("order", "ORD-").sort()).toEqual(["it", "nl", "us"]);
  });

  it("liefert leer für unbekanntes Präfix", () => {
    expect(regionsForSequencePrefix("invoice", "FOO-")).toEqual([]);
  });
});
