"use client";

import { useMemo } from "react";
import { useT } from "@/i18n/useT";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import type { CompanyBankingBrowseColumnId } from "@/components/company/CompanyBankingBrowseTable";

export const COMPANY_BANKING_LIST_COL_WIDTHS = {
  label: 160,
  scope: 120,
  holder: 140,
  iban: 180,
  bank: 140,
  primary: 120,
  status: 100,
  capabilities: 200,
  usage: 220,
  actions: 140,
} as const;

export const COMPANY_BANKING_LIST_COL_MIN_WIDTHS = {
  label: 100,
  scope: 88,
  holder: 88,
  iban: 120,
  bank: 88,
  primary: 80,
  status: 72,
  capabilities: 120,
  usage: 100,
  actions: 120,
} as const;

const STORAGE_KEY = "easy-erp:company-banking-list";

export function useCompanyBankingBrowseLayout() {
  const t = useT();

  const columns = useMemo(
    () =>
      (
        [
          {
            id: "label" as CompanyBankingBrowseColumnId,
            defaultWidth: COMPANY_BANKING_LIST_COL_WIDTHS.label,
            minWidth: COMPANY_BANKING_LIST_COL_MIN_WIDTHS.label,
            hideable: false,
            label: t("company.banking.table.label"),
          },
          {
            id: "scope" as CompanyBankingBrowseColumnId,
            defaultWidth: COMPANY_BANKING_LIST_COL_WIDTHS.scope,
            minWidth: COMPANY_BANKING_LIST_COL_MIN_WIDTHS.scope,
            label: t("company.banking.table.scope"),
          },
          {
            id: "holder" as CompanyBankingBrowseColumnId,
            defaultWidth: COMPANY_BANKING_LIST_COL_WIDTHS.holder,
            minWidth: COMPANY_BANKING_LIST_COL_MIN_WIDTHS.holder,
            label: t("company.banking.table.holder"),
          },
          {
            id: "iban" as CompanyBankingBrowseColumnId,
            defaultWidth: COMPANY_BANKING_LIST_COL_WIDTHS.iban,
            minWidth: COMPANY_BANKING_LIST_COL_MIN_WIDTHS.iban,
            label: t("company.banking.table.iban"),
          },
          {
            id: "bank" as CompanyBankingBrowseColumnId,
            defaultWidth: COMPANY_BANKING_LIST_COL_WIDTHS.bank,
            minWidth: COMPANY_BANKING_LIST_COL_MIN_WIDTHS.bank,
            label: t("company.banking.table.bank"),
          },
          {
            id: "primary" as CompanyBankingBrowseColumnId,
            defaultWidth: COMPANY_BANKING_LIST_COL_WIDTHS.primary,
            minWidth: COMPANY_BANKING_LIST_COL_MIN_WIDTHS.primary,
            label: t("company.banking.table.primary"),
          },
          {
            id: "status" as CompanyBankingBrowseColumnId,
            defaultWidth: COMPANY_BANKING_LIST_COL_WIDTHS.status,
            minWidth: COMPANY_BANKING_LIST_COL_MIN_WIDTHS.status,
            label: t("common.status"),
          },
          {
            id: "capabilities" as CompanyBankingBrowseColumnId,
            defaultWidth: COMPANY_BANKING_LIST_COL_WIDTHS.capabilities,
            minWidth: COMPANY_BANKING_LIST_COL_MIN_WIDTHS.capabilities,
            defaultVisible: true,
            label: t("company.banking.form.capabilitiesSection"),
          },
          {
            id: "usage" as CompanyBankingBrowseColumnId,
            defaultWidth: COMPANY_BANKING_LIST_COL_WIDTHS.usage,
            minWidth: COMPANY_BANKING_LIST_COL_MIN_WIDTHS.usage,
            label: t("company.banking.table.usage"),
          },
          {
            id: "actions" as CompanyBankingBrowseColumnId,
            defaultWidth: COMPANY_BANKING_LIST_COL_WIDTHS.actions,
            minWidth: COMPANY_BANKING_LIST_COL_MIN_WIDTHS.actions,
            hideable: false,
            label: t("company.banking.table.actions"),
          },
        ] as const
      ).map((col) => ({ ...col })),
    [t],
  );

  return useListBrowseTableLayout({ storageKey: STORAGE_KEY, columns });
}
