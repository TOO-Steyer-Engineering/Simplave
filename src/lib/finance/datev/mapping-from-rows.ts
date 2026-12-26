import type { DatevMapping } from "./types";

export type DatevAccountMapRow = {
  kind: "bank" | "expense" | "revenue" | "debtor_base" | "creditor_base";
  tax_rate_bps: number | null;
  account: string;
};

export type DatevBuMapRow = {
  direction: "sales" | "purchase";
  tax_rate_bps: number;
  bu_key: string;
};

export function datevMappingFromRows(input: {
  skr: DatevMapping["skr"];
  accountRows: DatevAccountMapRow[];
  buRows: DatevBuMapRow[];
}): DatevMapping {
  const revenueByTaxBps: Record<number, string> = {};
  let bank = "";
  let expenseDefault = "";
  let debtorBase = 10000;
  let creditorBase = 70000;
  for (const row of input.accountRows) {
    if (row.kind === "bank") bank = row.account;
    if (row.kind === "expense") expenseDefault = row.account;
    if (row.kind === "debtor_base") debtorBase = Number.parseInt(row.account, 10) || debtorBase;
    if (row.kind === "creditor_base") creditorBase = Number.parseInt(row.account, 10) || creditorBase;
    if (row.kind === "revenue" && row.tax_rate_bps != null) {
      revenueByTaxBps[row.tax_rate_bps] = row.account;
    }
  }
  const salesByTaxBps: Record<number, string> = {};
  const purchaseByTaxBps: Record<number, string> = {};
  for (const row of input.buRows) {
    if (row.direction === "sales") salesByTaxBps[row.tax_rate_bps] = row.bu_key;
    if (row.direction === "purchase") purchaseByTaxBps[row.tax_rate_bps] = row.bu_key;
  }
  return {
    skr: input.skr,
    accounts: { bank, expenseDefault, debtorBase, creditorBase, revenueByTaxBps },
    taxKeys: { salesByTaxBps, purchaseByTaxBps },
  };
}

export function datevRowsFromMapping(mapping: DatevMapping): {
  accountRows: DatevAccountMapRow[];
  buRows: DatevBuMapRow[];
} {
  const accountRows: DatevAccountMapRow[] = [
    { kind: "bank", tax_rate_bps: null, account: mapping.accounts.bank },
    { kind: "expense", tax_rate_bps: null, account: mapping.accounts.expenseDefault },
    { kind: "debtor_base", tax_rate_bps: null, account: String(mapping.accounts.debtorBase) },
    { kind: "creditor_base", tax_rate_bps: null, account: String(mapping.accounts.creditorBase) },
    ...Object.entries(mapping.accounts.revenueByTaxBps).map(([bps, account]) => ({
      kind: "revenue" as const,
      tax_rate_bps: Number(bps),
      account,
    })),
  ];
  const buRows: DatevBuMapRow[] = [
    ...Object.entries(mapping.taxKeys.salesByTaxBps).map(([bps, bu_key]) => ({
      direction: "sales" as const,
      tax_rate_bps: Number(bps),
      bu_key,
    })),
    ...Object.entries(mapping.taxKeys.purchaseByTaxBps).map(([bps, bu_key]) => ({
      direction: "purchase" as const,
      tax_rate_bps: Number(bps),
      bu_key,
    })),
  ];
  return { accountRows, buRows };
}
