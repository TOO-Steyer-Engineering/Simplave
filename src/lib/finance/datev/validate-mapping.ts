import type { DatevMapping } from "./types";

export type DatevMappingIssue = { code: string; message: string };

export function validateDatevMapping(mapping: DatevMapping): DatevMappingIssue[] {
  const issues: DatevMappingIssue[] = [];
  if (!mapping.accounts.bank?.trim()) {
    issues.push({ code: "MISSING_BANK", message: "Bank account is required." });
  }
  if (!mapping.accounts.expenseDefault?.trim()) {
    issues.push({ code: "MISSING_EXPENSE", message: "Default expense account is required." });
  }
  if (mapping.accounts.debtorBase < 1000) {
    issues.push({ code: "INVALID_DEBTOR_BASE", message: "Debtor base is too small." });
  }
  if (mapping.accounts.creditorBase < 1000) {
    issues.push({ code: "INVALID_CREDITOR_BASE", message: "Creditor base is too small." });
  }
  if (Object.keys(mapping.accounts.revenueByTaxBps).length === 0) {
    issues.push({ code: "MISSING_REVENUE_MAP", message: "Revenue accounts by tax rate are required." });
  }
  if (Object.keys(mapping.taxKeys.salesByTaxBps).length === 0) {
    issues.push({ code: "MISSING_SALES_TAX_KEY_MAP", message: "Sales BU keys by tax rate are required." });
  }
  if (Object.keys(mapping.taxKeys.purchaseByTaxBps).length === 0) {
    issues.push({ code: "MISSING_PURCHASE_TAX_KEY_MAP", message: "Purchase BU keys by tax rate are required." });
  }
  return issues;
}
