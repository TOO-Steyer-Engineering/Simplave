"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useMemo, useState } from "react";
import {
  CreateContactDialog,
  type PartyOption,
} from "@/components/finance/CreateContactDialog";
import type { CustomerFormInitial } from "@/components/finance/CustomerFormDialog";
import { CustomerFormDialog } from "@/components/finance/CustomerFormDialog";
import { EntityDocumentCreateProvider } from "@/components/documents/EntityDocumentCreateProvider";
import { FinanceListCsvExportActions } from "@/components/finance/FinanceListCsvExportActions";
import { FinanceContactViewDialog } from "@/components/finance/FinanceContactViewDialog";
import {
  FinancePartyViewDialog,
  type FinancePartyViewData,
} from "@/components/finance/FinancePartyViewDialog";
import { PartnerContactFormDialog } from "@/components/finance/PartnerContactFormDialog";
import type { VendorFormInitial } from "@/components/finance/VendorFormDialog";
import { VendorFormDialog } from "@/components/finance/VendorFormDialog";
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
import { contactBookRowToDetail } from "@/lib/finance/contact-book";
import {
  FINANCE_CONTACT_PARTY_TYPE_VALUES,
  FINANCE_CONTACTS_DEFAULT_QUERY,
  financeContactsQueryActive,
  filterFinanceContactRows,
  sortFinanceContactRows,
  type ContactBookRow,
} from "@/lib/finance/finance-contacts-client-query";
import type { ContactDetailPayload } from "@/lib/finance/load-contact-detail.server";
import {
  type ContactDetailTab,
  type PartnersContactsHubParams,
} from "@/lib/finance/partners-contacts-hub-url";
import { usePartnersContactsHubNav } from "@/lib/finance/use-partners-contacts-hub-nav";
import { Routes } from "@/lib/routes";
import type { EntityDocumentMenuCapabilities } from "@/lib/documents/entity-document-context";
import type { FinanceDocumentCreateFormOptions } from "@/lib/finance/finance-document-create-types";
import { financeKeys } from "@/lib/query/domain-keys";
import { useQueryScope } from "@/lib/query/query-scope";
import { useRscSeededQuery } from "@/lib/query/use-rsc-seeded-query";
import { ContactDetailPanel } from "./ContactDetailPanel";
import { ContactsBrowseList } from "./ContactsBrowseList";

export type { ContactBookRow };

const CONTACT_LIST_MIN_PX = 280;
const CONTACT_DETAIL_MIN_PX = 520;
const HUB_SHELL_CLASS =
  "flex min-h-0 flex-1 flex-col overflow-hidden rounded-none border-0 bg-transparent shadow-none";

type Props = {
  contacts: ContactBookRow[];
  customers: PartyOption[];
  vendors: PartyOption[];
  customerViewById: Record<string, CustomerFormInitial>;
  vendorViewById: Record<string, VendorFormInitial>;
  canWrite: boolean;
  documentMenuCapabilities: EntityDocumentMenuCapabilities;
  createOptions: FinanceDocumentCreateFormOptions;
  hubParams: PartnersContactsHubParams;
  selectedDetail: ContactDetailPayload | null;
};

export function FinanceContactsClient({
  contacts: contactsProp,
  customers,
  vendors,
  customerViewById,
  vendorViewById,
  canWrite,
  documentMenuCapabilities,
  createOptions,
  hubParams,
  selectedDetail,
}: Props) {
  const { tenantId } = useQueryScope();
  const contacts = useRscSeededQuery({
    queryKey: financeKeys.contacts(tenantId),
    initialData: contactsProp,
  });
  const t = useT();
  const isMobile = useIsMobile();
  const hubNav = usePartnersContactsHubNav();
  const [createOpen, setCreateOpen] = useState(false);
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [browseQuery, setBrowseQuery] = useState(FINANCE_CONTACTS_DEFAULT_QUERY);
  const [partyView, setPartyView] = useState<FinancePartyViewData | null>(null);
  const [customerEdit, setCustomerEdit] = useState<CustomerFormInitial | null>(null);
  const [vendorEdit, setVendorEdit] = useState<VendorFormInitial | null>(null);
  const [contactView, setContactView] = useState<ContactDetailData | null>(null);
  const [contactEdit, setContactEdit] = useState<ContactDetailData | null>(null);

  const contactViewById = useMemo(
    () =>
      Object.fromEntries(
        contacts.map((c) => [c.id, contactBookRowToDetail(c)]),
      ) as Record<string, ContactDetailData>,
    [contacts],
  );

  const partyTypeLabels = useMemo(
    () => ({
      customer: t("financeContacts.typeCustomer"),
      vendor: t("financeContacts.typeVendor"),
      free: t("financeContacts.typeFree"),
    }),
    [t],
  );

  const filtered = useMemo(() => {
    const filteredRows = filterFinanceContactRows(contacts, {
      query,
      partyType: browseQuery.partyType,
      filter_name: browseQuery.filter_name,
      filter_linkedCompany: browseQuery.filter_linkedCompany,
      partyTypeLabels,
    });
    return sortFinanceContactRows(filteredRows, browseQuery.sort, browseQuery.order);
  }, [contacts, query, browseQuery, partyTypeLabels]);

  const tableFiltersActive = financeContactsQueryActive(browseQuery);
  const browseFiltersActive = tableFiltersActive || query.trim() !== "";
  const showMobileDetail = Boolean(isMobile && hubParams.contactId);
  const selectedContactId = hubParams.contactId;
  const selectedPartyType = hubParams.partyType;

  function resetBrowseFilters() {
    clearListSearchQuery();
    setBrowseQuery(FINANCE_CONTACTS_DEFAULT_QUERY);
  }

  function selectContact(contactId: string, partyType: string) {
    hubNav({ contactId, partyType, detailTab: "core" });
  }

  const partyTypeFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...FINANCE_CONTACT_PARTY_TYPE_VALUES.map((type) => ({
      value: type,
      label: partyTypeLabels[type],
    })),
  ];

  const listToolbarEnd = (
    <ListBrowseFiltersPopover
      title={t("common.filter")}
      filtersActive={Boolean(
        browseQuery.partyType || browseQuery.filter_name || browseQuery.filter_linkedCompany,
      )}
      fields={[
        {
          id: "partyType",
          label: t("financeContacts.partyType"),
          value: browseQuery.partyType,
          onChange: (value) => setBrowseQuery((prev) => ({ ...prev, partyType: value })),
          options: partyTypeFilterOptions,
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
          id: "company",
          label: t("financeContacts.linkedCompany"),
          value: browseQuery.filter_linkedCompany,
          onChange: (value) =>
            setBrowseQuery((prev) => ({ ...prev, filter_linkedCompany: value })),
        },
      ]}
    />
  );

  const listExportActions = (
    <FinanceListCsvExportActions
      csvHref={`${Routes.finance.contacts}/export.csv`}
      excelHref={`${Routes.finance.contacts}/export-excel.csv`}
      csvLabel={t("financeContacts.linkExportCsv")}
      excelLabel={t("financeContacts.linkExportExcelCsv")}
      intro={t("financeContacts.exportsIntro")}
    />
  );

  const listHeaderActions = !isMobile ? (
    <>
      {listExportActions}
      {listToolbarEnd}
    </>
  ) : null;

  const listPanel = (
    <ContactsBrowseList
      contacts={filtered}
      emptyMessage={t("financeContacts.none")}
      selectedContactId={selectedContactId}
      selectedPartyType={selectedPartyType}
      onSelect={selectContact}
      partyTypeLabels={partyTypeLabels}
      documentMenuCapabilities={documentMenuCapabilities}
      headerActions={listHeaderActions}
      onOpenView={(row) => {
        const view = contactViewById[row.id];
        if (view) setContactView(view);
      }}
    />
  );

  const detailPanel = (
    <ContactDetailPanel
      data={selectedDetail}
      tab={hubParams.detailTab}
      onTabChange={(detailTab: ContactDetailTab) => hubNav({ detailTab })}
      onBack={
        isMobile ? () => hubNav({ contactId: "", partyType: "" }) : undefined
      }
      canWrite={canWrite}
    />
  );

  return (
    <EntityDocumentCreateProvider options={createOptions} enabled={canWrite}>
      <ListBrowsePageFrame>
        {isMobile && !showMobileDetail ? (
          <ListBrowsePageHeader
            title={t("financeContacts.title")}
            searchId="finance-contacts-search"
            searchValue={query}
            onSearchChange={() => {}}
            filtersActive={browseFiltersActive}
            onResetFilters={resetBrowseFilters}
            toolbarEnd={listToolbarEnd}
            exportActions={listExportActions}
          />
        ) : null}
        {canWrite ? (
          <CreateContactDialog
            open={createOpen}
            onOpenChange={setCreateOpen}
            customers={customers}
            vendors={vendors}
          />
        ) : null}
        <FinancePartyViewDialog
          open={partyView !== null}
          onOpenChange={(open) => {
            if (!open) setPartyView(null);
          }}
          party={partyView}
          canWrite={canWrite}
          onEdit={
            partyView && canWrite
              ? () => {
                  if (partyView.type === "customer") {
                    setCustomerEdit(partyView);
                  } else {
                    setVendorEdit(partyView);
                  }
                  setPartyView(null);
                }
              : undefined
          }
        />
        {canWrite ? (
          <>
            <CustomerFormDialog
              open={customerEdit !== null}
              onOpenChange={(open) => {
                if (!open) setCustomerEdit(null);
              }}
              mode="edit"
              customer={customerEdit}
              navigateOnCreate={false}
            />
            <VendorFormDialog
              open={vendorEdit !== null}
              onOpenChange={(open) => {
                if (!open) setVendorEdit(null);
              }}
              mode="edit"
              vendor={vendorEdit}
            />
          </>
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
              const customer = customerViewById[contact.partyId];
              if (customer) {
                setContactView(null);
                setPartyView({ type: "customer", ...customer });
              }
            } else if (contact.partyType === "vendor" && contact.partyId) {
              const vendor = vendorViewById[contact.partyId];
              if (vendor) {
                setContactView(null);
                setPartyView({ type: "vendor", ...vendor });
              }
            }
          }}
        />
        {canWrite && contactEdit ? (
          <PartnerContactFormDialog
            mode="edit"
            contact={contactEdit}
            customers={customers}
            vendors={vendors}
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
                  id="finance-contacts-list"
                  defaultSize="34%"
                  minSize={`${CONTACT_LIST_MIN_PX}px`}
                  className="min-w-0 overflow-hidden"
                >
                  <div className="h-full min-h-0 min-w-0 overflow-hidden">{listPanel}</div>
                </ResizablePanel>
                <ResizableHandle />
                <ResizablePanel
                  id="finance-contacts-detail"
                  defaultSize="66%"
                  minSize={`${CONTACT_DETAIL_MIN_PX}px`}
                  className="min-w-0 overflow-hidden"
                >
                  <div className="h-full min-h-0 min-w-0 overflow-hidden">{detailPanel}</div>
                </ResizablePanel>
              </ResizablePanelGroup>
            )}
          </div>
        </ListBrowseTableSlot>

        {!showMobileDetail ? (
          <p className={LIST_TABLE_COUNT_FOOTER_CLASS}>
            {filtered.length} / {contacts.length}
          </p>
        ) : null}
      </ListBrowsePageFrame>
    </EntityDocumentCreateProvider>
  );
}
