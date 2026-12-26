"use client";

import { useMemo } from "react";
import { useT } from "@/i18n/useT";
import { useListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import type { LegalEntityBrowseColumnId } from "@/components/company/LegalEntitiesBrowseTable";

export const LEGAL_ENTITIES_LIST_COL_WIDTHS = {
  name: 280,
  country: 88,
  legalForm: 140,
  registrationNo: 160,
  vatId: 140,
  city: 120,
  status: 100,
  actions: 100,
} as const;

export const LEGAL_ENTITIES_LIST_COL_MIN_WIDTHS = {
  name: 168,
  country: 64,
  legalForm: 88,
  registrationNo: 100,
  vatId: 88,
  city: 80,
  status: 72,
  actions: 88,
} as const;

const STORAGE_KEY = "easy-erp:company-legal-entities-list";

export function useLegalEntitiesBrowseLayout() {
  const t = useT();

  const columns = useMemo(
    () =>
      (
        [
          {
            id: "name" as LegalEntityBrowseColumnId,
            defaultWidth: LEGAL_ENTITIES_LIST_COL_WIDTHS.name,
            minWidth: LEGAL_ENTITIES_LIST_COL_MIN_WIDTHS.name,
            hideable: false,
            label: t("company.legalEntities.fields.name"),
          },
          {
            id: "country" as LegalEntityBrowseColumnId,
            defaultWidth: LEGAL_ENTITIES_LIST_COL_WIDTHS.country,
            minWidth: LEGAL_ENTITIES_LIST_COL_MIN_WIDTHS.country,
            label: t("company.legalEntities.fields.country"),
          },
          {
            id: "legalForm" as LegalEntityBrowseColumnId,
            defaultWidth: LEGAL_ENTITIES_LIST_COL_WIDTHS.legalForm,
            minWidth: LEGAL_ENTITIES_LIST_COL_MIN_WIDTHS.legalForm,
            label: t("company.legalForm.title"),
          },
          {
            id: "registrationNo" as LegalEntityBrowseColumnId,
            defaultWidth: LEGAL_ENTITIES_LIST_COL_WIDTHS.registrationNo,
            minWidth: LEGAL_ENTITIES_LIST_COL_MIN_WIDTHS.registrationNo,
            label: t("company.legalEntities.fields.registrationNo"),
          },
          {
            id: "vatId" as LegalEntityBrowseColumnId,
            defaultWidth: LEGAL_ENTITIES_LIST_COL_WIDTHS.vatId,
            minWidth: LEGAL_ENTITIES_LIST_COL_MIN_WIDTHS.vatId,
            label: t("company.legalEntities.fields.vatId"),
          },
          {
            id: "city" as LegalEntityBrowseColumnId,
            defaultWidth: LEGAL_ENTITIES_LIST_COL_WIDTHS.city,
            minWidth: LEGAL_ENTITIES_LIST_COL_MIN_WIDTHS.city,
            label: t("company.legalEntities.fields.city"),
          },
          {
            id: "status" as LegalEntityBrowseColumnId,
            defaultWidth: LEGAL_ENTITIES_LIST_COL_WIDTHS.status,
            minWidth: LEGAL_ENTITIES_LIST_COL_MIN_WIDTHS.status,
            label: t("common.status"),
          },
          {
            id: "actions" as LegalEntityBrowseColumnId,
            defaultWidth: LEGAL_ENTITIES_LIST_COL_WIDTHS.actions,
            minWidth: LEGAL_ENTITIES_LIST_COL_MIN_WIDTHS.actions,
            hideable: false,
            label: t("common.actions"),
          },
        ] as const
      ).map((col) => ({ ...col })),
    [t],
  );

  return useListBrowseTableLayout({ storageKey: STORAGE_KEY, columns });
}
