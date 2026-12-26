import { describe, expect, it } from "vitest";
import {
  detachBankIdFromSnapshot,
  formatCorrespondentLinkedLine,
  historicalBankActionDecision,
} from "../company-bank-history-adjust";

describe("Korrespondenz in der Bankliste", () => {
  it("formatiert den Verknüpft-Block", () => {
    expect(
      formatCorrespondentLinkedLine({
        currencyCode: "EUR",
        bankName: "RAIFFEISEN ZENTRALBANK OESTERREICH AG",
        swift: "RZBAATWW",
        accountNumber: "000-00.000.000",
      }),
    ).toBe("EUR · RAIFFEISEN ZENTRALBANK OESTERREICH AG · RZBAATWW · 000-00.000.000");
  });
});

describe("historische Kontolöschung", () => {
  const snapshotOnly = {
    deleteBlockerReason: "snapshot_only" as const,
    canDeactivate: true,
    snapshotFrozenCount: 1,
    buckets: {
      vendorPaymentRunsLive: 0,
      vendorPaymentRunsSnapshot: 0,
      vendorPaymentRunsApprovedOrSubmitted: 0,
      vendorPaymentRunExportsLive: 0,
      vendorPaymentRunExportsSnapshot: 0,
    },
  };

  it("erlaubt Löschen mit Bezugsanpassung und Archiv bei reiner Historie", () => {
    expect(historicalBankActionDecision(snapshotOnly, true)).toEqual({
      canDeleteWithAdjust: true,
      canArchive: true,
      blockedByVendorPayment: false,
    });
  });

  it("blockiert Löschen bei Zahlungslauf-Historie, Archiv bleibt", () => {
    expect(
      historicalBankActionDecision(
        {
          ...snapshotOnly,
          buckets: { ...snapshotOnly.buckets, vendorPaymentRunsSnapshot: 1 },
        },
        true,
      ),
    ).toEqual({
      canDeleteWithAdjust: false,
      canArchive: true,
      blockedByVendorPayment: true,
    });
  });

  it("löst nur den passenden bank.id-Bezug", () => {
    const snap = {
      version: 1,
      bank: { id: "acc-1", iban: "KZ000000000000000000", bankName: "Kaspi" },
    };
    const detached = detachBankIdFromSnapshot(snap, "acc-1");
    expect(detached.changed).toBe(true);
    expect(detached.next).toEqual({
      version: 1,
      bank: { id: null, iban: "KZ000000000000000000", bankName: "Kaspi" },
    });
    expect(detachBankIdFromSnapshot(snap, "other").changed).toBe(false);
  });
});
