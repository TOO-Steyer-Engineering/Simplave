"use client";

import type { AccountsPayableStatus } from "@/lib/finance/accounts-payable-types";

export const ECF_AP_STATUS_VALUES: AccountsPayableStatus[] = [
  "draft",
  "open",
  "partially_paid",
  "paid",
  "void",
];

export const ECF_AP_STATUS_LABEL_KEY: Record<AccountsPayableStatus, string> = {
  draft: "financeAccountsPayable.statusDraft",
  open: "financeAccountsPayable.statusOpen",
  partially_paid: "financeAccountsPayable.statusPartiallyPaid",
  paid: "financeAccountsPayable.statusPaid",
  void: "financeAccountsPayable.statusVoid",
};

export const ECF_SECTION_FILTER_KEYS = ["", "observed", "inflow", "outflow", "planned"] as const;
export type EcfSectionFilterKey = (typeof ECF_SECTION_FILTER_KEYS)[number];

export const ECF_TIER_FILTER_KEYS = ["", "reference", "expected", "limited"] as const;
export type EcfTierFilterKey = (typeof ECF_TIER_FILTER_KEYS)[number];
