import type { CompanyBankCorrespondent } from "./company-bank-correspondent";

export type HistoricalBankUsageSlice = {
  deleteBlockerReason: "none" | "live_only" | "snapshot_only" | "mixed" | "primary";
  canDeactivate: boolean;
  snapshotFrozenCount: number;
  buckets: {
    vendorPaymentRunsLive?: number;
    vendorPaymentRunsSnapshot?: number;
    vendorPaymentRunsApprovedOrSubmitted?: number;
    vendorPaymentRunExportsLive?: number;
    vendorPaymentRunExportsSnapshot?: number;
  };
};

export type HistoricalBankActionDecision = {
  /** Löschen nach Lösen des Live-Bezugs in eingefrorenen Belegen. */
  canDeleteWithAdjust: boolean;
  /** Deaktivieren, Konto bleibt für die Historie erhalten. */
  canArchive: boolean;
  blockedByVendorPayment: boolean;
};

export function formatCorrespondentLinkedLine(
  row: Pick<CompanyBankCorrespondent, "currencyCode" | "bankName" | "swift" | "accountNumber">,
): string {
  return [row.currencyCode, row.bankName, row.swift, row.accountNumber].filter(Boolean).join(" · ");
}

function vendorPaymentBlocksAdjust(usage: HistoricalBankUsageSlice): boolean {
  const b = usage.buckets;
  return (
    (b.vendorPaymentRunsLive ?? 0) > 0 ||
    (b.vendorPaymentRunsSnapshot ?? 0) > 0 ||
    (b.vendorPaymentRunsApprovedOrSubmitted ?? 0) > 0 ||
    (b.vendorPaymentRunExportsLive ?? 0) > 0 ||
    (b.vendorPaymentRunExportsSnapshot ?? 0) > 0
  );
}

/**
 * Historische Dokument-Snapshots blockieren kein Löschen, wenn der Live-Bezug
 * gelöst wird. Zahlungsläufe mit RESTRICT bleiben hart blockiert; Archiv bleibt.
 */
export function historicalBankActionDecision(
  usage: HistoricalBankUsageSlice | null | undefined,
  isActive: boolean,
): HistoricalBankActionDecision {
  if (!usage || usage.deleteBlockerReason !== "snapshot_only") {
    return { canDeleteWithAdjust: false, canArchive: false, blockedByVendorPayment: false };
  }
  const blockedByVendorPayment = vendorPaymentBlocksAdjust(usage);
  return {
    canDeleteWithAdjust: !blockedByVendorPayment && usage.snapshotFrozenCount > 0,
    canArchive: isActive && usage.canDeactivate,
    blockedByVendorPayment,
  };
}

/** Eingefrorene Zahlungsdaten bleiben, der Live-Kontobezug (`bank.id`) wird gelöst. */
export function detachBankIdFromSnapshot(
  snapshot: unknown,
  accountId: string,
): { changed: boolean; next: unknown } {
  if (!snapshot || typeof snapshot !== "object") return { changed: false, next: snapshot };
  const snap = snapshot as { bank?: { id?: string | null } | null };
  if (!snap.bank || snap.bank.id !== accountId) return { changed: false, next: snapshot };
  return {
    changed: true,
    next: { ...snap, bank: { ...snap.bank, id: null } },
  };
}
