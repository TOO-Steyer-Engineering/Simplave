"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useMemo, useState } from "react";
import type { CustomerFormInitial } from "@/components/finance/CustomerFormDialog";
import { CustomerFormDialog } from "@/components/finance/CustomerFormDialog";
import { EntityDocumentCreateProvider } from "@/components/documents/EntityDocumentCreateProvider";
import { FinanceContactViewDialog } from "@/components/finance/FinanceContactViewDialog";
import {
  FinancePartyViewDialog,
  type FinancePartyViewData,
} from "@/components/finance/FinancePartyViewDialog";
import { PartnerContactFormDialog } from "@/components/finance/PartnerContactFormDialog";
import { FinanceListCsvExportActions } from "@/components/finance/FinanceListCsvExportActions";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListBrowseFiltersPopover } from "@/components/ui/list-browse-filters-popover";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { useT } from "@/i18n/useT";
import { useIsMobile } from "@/hooks/use-mobile";
import type { ContactDetailData } from "@/lib/finance/contact-book";
import type { CustomerDetailPayload } from "@/lib/finance/load-customer-detail.server";
import {
  type CustomerDetailTab,
  type PartnersCustomersHubParams,
} from "@/lib/finance/partners-customers-hub-url";
import { usePartnersCustomersHubNav } from "@/lib/finance/use-partners-customers-hub-nav";
import { Routes } from "@/lib/routes";
import {
  FINANCE_PARTY_LIST_DEFAULT_QUERY,
  FINANCE_PARTY_STATUS_VALUES,
  financePartyListQueryActive,
  filterFinancePartyListRows,
  sortFinancePartyListRows,
} from "@/lib/finance/finance-party-list-client-query";
import type { EntityDocumentMenuCapabilities } from "@/lib/documents/entity-document-context";
import type { FinanceDocumentCreateFormOptions } from "@/lib/finance/finance-document-create-types";
import { financeKeys } from "@/lib/query/domain-keys";
import { useQueryScope } from "@/lib/query/query-scope";
import { useRscSeededQuery } from "@/lib/query/use-rsc-seeded-query";
import { CustomerDetailPanel } from "./CustomerDetailPanel";
import { CustomersBrowseList } from "./CustomersBrowseList";

const CUSTOMER_LIST_MIN_PX = 280;
const CUSTOMER_DETAIL_MIN_PX = 520;
const HUB_SHELL_CLASS =
  "flex min-h-0 flex-1 flex-col overflow-hidden rounded-none border-0 bg-transparent shadow-none";

export type { CustomerBrowseRow as CustomerListRow } from "./CustomersBrowseList";
import type { CustomerBrowseRow } from "./CustomersBrowseList";

type Props = {
  customers: CustomerBrowseRow[];
  customerViewById: Record<string, CustomerFormInitial>;
  contactViewById: Record<string, ContactDetailData>;
  canWrite: boolean;
  error?: string;
  documentMenuCapabilities: EntityDocumentMenuCapabilities;
  createOptions: FinanceDocumentCreateFormOptions;
  hubParams: PartnersCustomersHubParams;
  selectedDetail: CustomerDetailPayload | null;
};

export default function FinanceCustomersClient({
  customers: customersProp,
  customerViewById,
  contactViewById,
  canWrite,
  error,
  documentMenuCapabilities,
  createOptions,
  hubParams,
  selectedDetail,
}: Props) {
  const { tenantId } = useQueryScope();
  const customers = useRscSeededQuery({
    queryKey: financeKeys.customers(tenantId),
    initialData: customersProp,
  });
  const t = useT();
  const isMobile = useIsMobile();
  const hubNav = usePartnersCustomersHubNav();
  const [createOpen, setCreateOpen] = useState(false);
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [browseQuery, setBrowseQuery] = useState(FINANCE_PARTY_LIST_DEFAULT_QUERY);
  const [partyView, setPartyView] = useState<FinancePartyViewData | null>(null);
  const [customerEdit, setCustomerEdit] = useState<CustomerFormInitial | null>(null);
  const [contactView, setContactView] = useState<ContactDetailData | null>(null);
  const [contactEdit, setContactEdit] = useState<ContactDetailData | null>(null);

  const statusLabels: Record<string, string> = useMemo(
    () => ({
      active: t("financeCustomers.status.active"),
      inactive: t("financeCustomers.status.inactive"),
      blocked: t("financeCustomers.status.blocked"),
    }),
    [t],
  );

  const filtered = useMemo(() => {
    const filteredRows = filterFinancePartyListRows(
      customers,
      (c) => c.customer_number,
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
      (c) => c.customer_number,
      browseQuery.sort,
      browseQuery.order,
    );
  }, [customers, query, browseQuery, statusLabels]);

  const tableFiltersActive = financePartyListQueryActive(browseQuery);
  const browseFiltersActive = tableFiltersActive || query.trim() !== "";
  const showMobileDetail = Boolean(isMobile && hubParams.customerId);
  const selectedCustomerId = hubParams.customerId;

  function resetBrowseFilters() {
    clearListSearchQuery();
    setBrowseQuery(FINANCE_PARTY_LIST_DEFAULT_QUERY);
  }

  function selectCustomer(customerId: string) {
    hubNav({ customerId, detailTab: "core" });
  }

  const statusFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...FINANCE_PARTY_STATUS_VALUES.map((status) => ({
      value: status,
      label: statusLabels[status] ?? status,
    })),
  ];

  if (error) {
    return (
      <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] p-4 text-sm text-[var(--status-bad-fg)]">
        {error}
      </div>
    );
  }

  const listToolbarEnd = (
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
      csvHref={`${Routes.finance.customers}/export.csv`}
      excelHref={`${Routes.finance.customers}/export-excel.csv`}
      csvLabel={t("finance.customers.linkExportCsv")}
      excelLabel={t("finance.customers.linkExportExcelCsv")}
      intro={t("finance.customers.exportsIntro")}
    />
  );

  const listHeaderActions = !isMobile ? (
    <>
      {listExportActions}
      {listToolbarEnd}
    </>
  ) : null;

  const listPanel = (
    <CustomersBrowseList
      customers={filtered}
      emptyMessage={t("finance.customers.none")}
      selectedCustomerId={selectedCustomerId}
      onSelect={selectCustomer}
      statusLabels={statusLabels}
      documentMenuCapabilities={documentMenuCapabilities}
      headerActions={listHeaderActions}
      onOpenView={(customerId) => {
        const view = customerViewById[customerId];
        if (view) setPartyView({ type: "customer", ...view });
      }}
    />
  );

  const detailPanel = (
    <CustomerDetailPanel
      data={selectedDetail}
      tab={hubParams.detailTab}
      onTabChange={(detailTab: CustomerDetailTab) => hubNav({ detailTab })}
      onBack={isMobile ? () => hubNav({ customerId: "" }) : undefined}
    />
  );

  return (
    <EntityDocumentCreateProvider options={createOptions} enabled={canWrite}>
      <ListBrowsePageFrame>
        {isMobile && !showMobileDetail ? (
          <ListBrowsePageHeader
            title={t("finance.customers.title")}
            searchId="finance-customers-search"
            searchValue={query}
            onSearchChange={() => {}}
            filtersActive={browseFiltersActive}
            onResetFilters={resetBrowseFilters}
            toolbarEnd={listToolbarEnd}
            exportActions={listExportActions}
          />
        ) : null}
        {canWrite ? (
          <CustomerFormDialog open={createOpen} onOpenChange={setCreateOpen} mode="create" />
        ) : null}
        <FinancePartyViewDialog
          open={partyView !== null}
          onOpenChange={(open) => {
            if (!open) setPartyView(null);
          }}
          party={partyView}
          canWrite={canWrite}
          onEdit={
            partyView?.type === "customer" && canWrite
              ? () => {
                  setCustomerEdit(partyView);
                  setPartyView(null);
                }
              : undefined
          }
        />
        {canWrite ? (
          <CustomerFormDialog
            open={customerEdit !== null}
            onOpenChange={(open) => {
              if (!open) setCustomerEdit(null);
            }}
            mode="edit"
            customer={customerEdit}
            navigateOnCreate={false}
          />
        ) : null}
        <FinanceContactViewDialog
          open={contactView !== null}
          onOpenChange={(open) => {
            if (!open) setContactView(null);
          }}
          contact={contactView}
          canWrite={canWrite}
          onEdit={
            canWrite
              ? () => {
                  if (contactView) {
                    setContactEdit(contactView);
                    setContactView(null);
                  }
                }
              : undefined
          }
          onOpenParty={(contact) => {
            if (contact.partyType === "customer" && contact.partyId) {
              const view = customerViewById[contact.partyId];
              if (view) {
                setContactView(null);
                setPartyView({ type: "customer", ...view });
              }
            }
          }}
        />
        {canWrite && contactEdit ? (
          <PartnerContactFormDialog
            mode="edit"
            contact={contactEdit}
            open={contactEdit !== null}
            onOpenChange={(open) => {
              if (!open) setContactEdit(null);
            }}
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
                  id="finance-customers-list"
                  defaultSize="34%"
                  minSize={`${CUSTOMER_LIST_MIN_PX}px`}
                  className="min-w-0 overflow-hidden"
                >
                  <div className="h-full min-h-0 min-w-0 overflow-hidden">{listPanel}</div>
                </ResizablePanel>
                <ResizableHandle />
                <ResizablePanel
                  id="finance-customers-detail"
                  defaultSize="66%"
                  minSize={`${CUSTOMER_DETAIL_MIN_PX}px`}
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
            {filtered.length} {t("finance.customers.title")}
          </div>
        ) : null}
      </ListBrowsePageFrame>
    </EntityDocumentCreateProvider>
  );
}
