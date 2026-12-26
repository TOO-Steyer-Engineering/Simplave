"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useMemo, useState } from "react";
import {
  FinancePartyViewDialog,
  type FinancePartyViewData,
} from "@/components/finance/FinancePartyViewDialog";
import { FinanceListCsvExportActions } from "@/components/finance/FinanceListCsvExportActions";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListBrowseFiltersPopover } from "@/components/ui/list-browse-filters-popover";
import type { VendorFormInitial } from "@/components/finance/VendorFormDialog";
import { VendorFormDialog } from "@/components/finance/VendorFormDialog";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { useT } from "@/i18n/useT";
import { useIsMobile } from "@/hooks/use-mobile";
import type { VendorDetailPayload } from "@/lib/finance/load-vendor-detail.server";
import {
  type PartnersVendorsHubParams,
  type VendorDetailTab,
} from "@/lib/finance/partners-vendors-hub-url";
import { usePartnersVendorsHubNav } from "@/lib/finance/use-partners-vendors-hub-nav";
import { Routes } from "@/lib/routes";
import {
  FINANCE_PARTY_LIST_DEFAULT_QUERY,
  FINANCE_PARTY_STATUS_VALUES,
  financePartyListQueryActive,
  filterFinancePartyListRows,
  sortFinancePartyListRows,
} from "@/lib/finance/finance-party-list-client-query";
import type { EntityDocumentMenuCapabilities } from "@/lib/documents/entity-document-context";
import { financeKeys } from "@/lib/query/domain-keys";
import { useQueryScope } from "@/lib/query/query-scope";
import { useRscSeededQuery } from "@/lib/query/use-rsc-seeded-query";
import { VendorDetailPanel } from "./VendorDetailPanel";
import { VendorsBrowseList } from "./VendorsBrowseList";

const VENDOR_LIST_MIN_PX = 280;
const VENDOR_DETAIL_MIN_PX = 520;
const HUB_SHELL_CLASS =
  "flex min-h-0 flex-1 flex-col overflow-hidden rounded-none border-0 bg-transparent shadow-none";

export type VendorListRow = {
  id: string;
  vendor_number: string | null;
  name: string;
  vat_id: string | null;
  status: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  primary_contact_id: string | null;
  primary_contact_name: string | null;
  primary_contact_role: string | null;
  primary_contact_email: string | null;
  primary_contact_phone: string | null;
};

type Props = {
  vendors: VendorListRow[];
  vendorViewById: Record<string, VendorFormInitial>;
  canWrite: boolean;
  ok?: string;
  error?: string;
  documentMenuCapabilities: EntityDocumentMenuCapabilities;
  hubParams: PartnersVendorsHubParams;
  selectedDetail: VendorDetailPayload | null;
};

export function FinanceVendorsClient({
  vendors: vendorsProp,
  vendorViewById,
  canWrite,
  ok,
  error,
  documentMenuCapabilities,
  hubParams,
  selectedDetail,
}: Props) {
  const { tenantId } = useQueryScope();
  const vendors = useRscSeededQuery({
    queryKey: financeKeys.vendors(tenantId),
    initialData: vendorsProp,
  });
  const t = useT();
  const isMobile = useIsMobile();
  const hubNav = usePartnersVendorsHubNav();
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [browseQuery, setBrowseQuery] = useState(FINANCE_PARTY_LIST_DEFAULT_QUERY);
  const [createOpen, setCreateOpen] = useState(false);
  const [partyView, setPartyView] = useState<FinancePartyViewData | null>(null);
  const [vendorEdit, setVendorEdit] = useState<VendorFormInitial | null>(null);

  const statusLabels: Record<string, string> = useMemo(
    () => ({
      active: t("financeVendors.status.active"),
      inactive: t("financeVendors.status.inactive"),
      blocked: t("financeVendors.status.blocked"),
    }),
    [t],
  );

  const filtered = useMemo(() => {
    const filteredRows = filterFinancePartyListRows(
      vendors,
      (v) => v.vendor_number,
      {
        query,
        status: browseQuery.status,
        filter_name: browseQuery.filter_name,
        filter_vatId: browseQuery.filter_vatId,
        filter_primaryContact: browseQuery.filter_primaryContact,
        statusLabels,
      },
    );
    return sortFinancePartyListRows(
      filteredRows,
      (v) => v.vendor_number,
      browseQuery.sort,
      browseQuery.order,
    );
  }, [vendors, query, browseQuery, statusLabels]);

  const tableFiltersActive = financePartyListQueryActive(browseQuery);
  const browseFiltersActive = tableFiltersActive || query.trim() !== "";
  const showMobileDetail = Boolean(isMobile && hubParams.vendorId && selectedDetail);
  const selectedVendorId = hubParams.vendorId;

  function resetBrowseFilters() {
    clearListSearchQuery();
    setBrowseQuery(FINANCE_PARTY_LIST_DEFAULT_QUERY);
  }

  function selectVendor(vendorId: string) {
    hubNav({ vendorId, detailTab: "core" });
  }

  function openVendorView(vendorId: string) {
    const view = vendorViewById[vendorId];
    if (view) setPartyView({ type: "vendor", ...view });
  }

  const statusFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...FINANCE_PARTY_STATUS_VALUES.map((status) => ({
      value: status,
      label: statusLabels[status] ?? status,
    })),
  ];

  if (error && !ok) {
    return (
      <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] p-4 text-sm text-[var(--status-bad-fg)]">
        {decodeURIComponent(error)}
      </div>
    );
  }

  const listFilters = (
    <ListBrowseFiltersPopover
      title={t("common.filter")}
      filtersActive={Boolean(
        browseQuery.status || browseQuery.filter_name || browseQuery.filter_vatId,
      )}
      fields={[
        {
          id: "status",
          label: t("common.status"),
          value: browseQuery.status,
          onChange: (value) => setBrowseQuery((prev) => ({ ...prev, status: value })),
          options: statusFilterOptions,
        },
        {
          type: "text",
          id: "name",
          label: t("common.name"),
          value: browseQuery.filter_name,
          onChange: (value) => setBrowseQuery((prev) => ({ ...prev, filter_name: value })),
        },
        {
          type: "text",
          id: "vat",
          label: t("financeCustomers.vatId"),
          value: browseQuery.filter_vatId,
          onChange: (value) => setBrowseQuery((prev) => ({ ...prev, filter_vatId: value })),
        },
      ]}
    />
  );

  const listExportActions = (
    <FinanceListCsvExportActions
      csvHref={`${Routes.finance.vendors}/export.csv`}
      excelHref={`${Routes.finance.vendors}/export-excel.csv`}
      csvLabel={t("financeVendors.linkExportCsv")}
      excelLabel={t("financeVendors.linkExportExcelCsv")}
      intro={t("financeVendors.exportsIntro")}
    />
  );

  const listHeaderActions = !isMobile ? (
    <>
      {listExportActions}
      {listFilters}
    </>
  ) : null;

  const listPanel = (
    <VendorsBrowseList
      vendors={filtered}
      emptyMessage={t("common.noData")}
      selectedVendorId={selectedVendorId}
      onSelect={selectVendor}
      statusLabels={statusLabels}
      documentMenuCapabilities={documentMenuCapabilities}
      headerActions={listHeaderActions}
      onOpenView={openVendorView}
    />
  );

  const detailPanel = (
    <VendorDetailPanel
      data={selectedDetail}
      tab={hubParams.detailTab}
      onTabChange={(detailTab: VendorDetailTab) => hubNav({ detailTab })}
      onBack={isMobile ? () => hubNav({ vendorId: "" }) : undefined}
    />
  );

  return (
    <ListBrowsePageFrame>
      {ok ? (
        <div className="rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-4 py-3 text-sm text-[var(--status-ok-fg)]">
          {ok === "created" ? t("common.created") : ok === "deleted" ? t("common.deleted") : ok}
        </div>
      ) : null}
      {isMobile && !showMobileDetail ? (
        <ListBrowsePageHeader
          title={t("financeVendors.title")}
          searchId="finance-vendors-search"
          searchValue={query}
          onSearchChange={() => {}}
          filtersActive={browseFiltersActive}
          onResetFilters={resetBrowseFilters}
          toolbarEnd={listFilters}
          exportActions={listExportActions}
        />
      ) : null}
      {canWrite ? (
        <VendorFormDialog open={createOpen} onOpenChange={setCreateOpen} mode="create" />
      ) : null}
      <FinancePartyViewDialog
        open={partyView !== null}
        onOpenChange={(open) => {
          if (!open) setPartyView(null);
        }}
        party={partyView}
        canWrite={canWrite}
        onEdit={
          partyView?.type === "vendor" && canWrite
            ? () => {
                setVendorEdit(partyView);
                setPartyView(null);
              }
            : undefined
        }
      />
      {canWrite ? (
        <VendorFormDialog
          open={vendorEdit !== null}
          onOpenChange={(open) => {
            if (!open) setVendorEdit(null);
          }}
          mode="edit"
          vendor={vendorEdit}
        />
      ) : null}

      <ListBrowseTableSlot fillAvailable>
        <div className={HUB_SHELL_CLASS}>
          {isMobile ? (
            showMobileDetail ? detailPanel : listPanel
          ) : (
            <ResizablePanelGroup
              orientation="horizontal"
              className="min-h-0 min-w-0 flex-1 overflow-hidden"
            >
              <ResizablePanel
                id="finance-vendors-list"
                defaultSize="34%"
                minSize={`${VENDOR_LIST_MIN_PX}px`}
                className="min-w-0 overflow-hidden"
              >
                <div className="h-full min-h-0 min-w-0 overflow-hidden">{listPanel}</div>
              </ResizablePanel>
              <ResizableHandle />
              <ResizablePanel
                id="finance-vendors-detail"
                defaultSize="66%"
                minSize={`${VENDOR_DETAIL_MIN_PX}px`}
                className="min-w-0 overflow-hidden"
              >
                <div className="h-full min-h-0 min-w-0 overflow-hidden">{detailPanel}</div>
              </ResizablePanel>
            </ResizablePanelGroup>
          )}
        </div>
      </ListBrowseTableSlot>

      {!showMobileDetail ? (
        <div className={LIST_TABLE_COUNT_FOOTER_CLASS}>
          {filtered.length} {t("finance.vendors")}
        </div>
      ) : null}
    </ListBrowsePageFrame>
  );
}
