"use client";
import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";

import { useEffect, useMemo, useState, useTransition } from "react";
import {
  BankAccountLinkedCorrespondents,
  CompanyBankingBrowseTable,
  type BankingSortKey,
  scopeOf,
  scopeI18nKey,
} from "@/components/company/CompanyBankingBrowseTable";
import { useSaveFeedback } from "@/components/save-state";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { useAreaCreateActionBridge } from "@/components/shell/AreaCreateContext";
import { ShellPageHintButton } from "@/components/shell/ShellPageHintButton";
import { ButtonGroup } from "@/components/ui/button-group";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import { useCompanyBankingBrowseLayout } from "@/lib/company/use-company-banking-browse-layout";
import type { CompanyBankingBrowseColumnId } from "@/components/company/CompanyBankingBrowseTable";
import { useIsMobile } from "@/hooks/use-mobile";
import { useT } from "@/i18n/useT";
import { MOBILE_TAP_SECONDARY_ROW_CLASS } from "@/lib/ui/mobile-tap";
import { CurrencyCombobox, useDefaultCurrencyCode } from "@/components/system/CurrencyCombobox";
import type {
  CompanyBankAccountDTO,
  BankingScopeForm,
  SaveCompanyBankAccountInput,
  BankingStatusPayload,
  UsageSummaryMap,
} from "./actions";
import type { CompanyBankAccountCapabilities } from "@/lib/company/company-bank-capabilities-types";
import {
  EXPORT_PROFILE_CODES,
  PAYMENT_REFERENCE_RULES,
  REMITTANCE_RULES,
  type ExportProfileCode,
  type PaymentReferenceRule,
  type RemittanceRule,
} from "@/lib/company/company-bank-capabilities-types";
import type { CompanyBankDropReadinessResult } from "@/lib/company/company-bank-drop-readiness";
import type { CompanyBankReadinessResult } from "@/lib/company/company-bank-readiness";
import type {
  CompanyBankCorrespondent,
  CompanyBankCorrespondentInput,
} from "@/lib/company/company-bank-correspondent";
import {
  saveCompanyBankAccount,
  setCompanyBankAccountActive,
  setPrimaryForScope,
  deleteCompanyBankAccount,
} from "./actions";
import { buildBankingPageStatusHint } from "./banking-page-status-hint";
import { historicalBankActionDecision } from "@/lib/company/company-bank-history-adjust";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  formDialogContentClass,
  formDialogFooterClass,
} from "@/lib/ui/dialog-form-patterns";

type LegalEntityOpt = { id: string; name: string };
type LocationOpt = { id: string; name: string; legal_entity_id: string | null };

type Props = {
  initialAccounts: CompanyBankAccountDTO[];
  legalEntities: LegalEntityOpt[];
  locations: LocationOpt[];
  bankingStatus: BankingStatusPayload;
  dropReadinessResult?: CompanyBankDropReadinessResult;
  usageSummaries?: UsageSummaryMap;
  capabilitiesMap?: Record<string, CompanyBankAccountCapabilities>;
  readinessMap?: Record<string, CompanyBankReadinessResult>;
  correspondentsByAccountId?: Record<string, CompanyBankCorrespondent[]>;
  /** Seitenhinweis (Hilfe) — rechts neben dem View-Switcher. */
  pageHint?: { title: string; body: string };
};

type ViewMode = "cards" | "table";
type ScopeFilter = "all" | BankingScopeForm;

export function CompanyBankingClient({
  initialAccounts,
  legalEntities,
  locations,
  bankingStatus,
  dropReadinessResult,
  usageSummaries,
  capabilitiesMap,
  readinessMap,
  correspondentsByAccountId: initialCorrespondentsByAccountId,
  pageHint,
}: Props) {
  const t = useT();
  const isMobile = useIsMobile();
  const tapRow = isMobile ? MOBILE_TAP_SECONDARY_ROW_CLASS : undefined;
  const { showPersistSuccess, showPersistError } = useSaveFeedback();
  const [accounts, setAccounts] = useState(initialAccounts);
  const [correspondentsByAccountId, setCorrespondentsByAccountId] = useState(
    initialCorrespondentsByAccountId ?? {},
  );
  const [viewMode, setViewMode] = useState<ViewMode>("table");
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [labelFilter, setLabelFilter] = useState("");
  const [holderFilter, setHolderFilter] = useState("");
  const [ibanFilter, setIbanFilter] = useState("");
  const [bankFilter, setBankFilter] = useState("");
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>("all");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortKey, setSortKey] = useState<BankingSortKey>("label");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [formOpen, setFormOpen] = useState(false);
  const [historyActionId, setHistoryActionId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const tableLayout = useCompanyBankingBrowseLayout();

  useEffect(() => {
    setAccounts(initialAccounts);
  }, [initialAccounts]);

  useEffect(() => {
    setCorrespondentsByAccountId(initialCorrespondentsByAccountId ?? {});
  }, [initialCorrespondentsByAccountId]);

  const scopeFilterOptions = useMemo(
    () => [
      { value: "", label: t("company.banking.filters.scopeAll") },
      { value: "company", label: t("company.banking.scope.company") },
      { value: "legal_entity", label: t("company.banking.scope.legalEntity") },
      { value: "location", label: t("company.banking.scope.location") },
    ],
    [t],
  );

  const statusFilterOptions = useMemo(
    () => [
      { value: "", label: t("common.all") },
      { value: "active", label: t("common.active") },
      { value: "inactive", label: t("company.banking.badges.inactive") },
    ],
    [t],
  );

  const filteredSorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    const labelQ = labelFilter.trim().toLowerCase();
    const holderQ = holderFilter.trim().toLowerCase();
    const ibanQ = ibanFilter.trim().toLowerCase();
    const bankQ = bankFilter.trim().toLowerCase();
    let rows = [...accounts];
    if (q) {
      rows = rows.filter((a) =>
        [a.accountLabel, a.accountHolder, a.iban, a.bankName, t(scopeI18nKey(scopeOf(a)))]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q),
      );
    }
    if (labelQ) {
      rows = rows.filter((a) => (a.accountLabel ?? "").toLowerCase().includes(labelQ));
    }
    if (holderQ) {
      rows = rows.filter((a) => (a.accountHolder ?? "").toLowerCase().includes(holderQ));
    }
    if (ibanQ) {
      rows = rows.filter((a) => (a.iban ?? "").toLowerCase().includes(ibanQ));
    }
    if (bankQ) {
      rows = rows.filter((a) => (a.bankName ?? "").toLowerCase().includes(bankQ));
    }
    if (scopeFilter !== "all") {
      rows = rows.filter((a) => scopeOf(a) === scopeFilter);
    }
    if (statusFilter === "active") {
      rows = rows.filter((a) => a.isActive);
    } else if (statusFilter === "inactive") {
      rows = rows.filter((a) => !a.isActive);
    }
    rows.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "iban") {
        cmp = (a.iban ?? "").localeCompare(b.iban ?? "");
      } else if (sortKey === "scope") {
        cmp = scopeOf(a).localeCompare(scopeOf(b));
      } else {
        cmp = (a.accountLabel ?? "").localeCompare(b.accountLabel ?? "");
      }
      return sortOrder === "asc" ? cmp : -cmp;
    });
    return rows;
  }, [
    accounts,
    query,
    labelFilter,
    holderFilter,
    ibanFilter,
    bankFilter,
    scopeFilter,
    statusFilter,
    sortKey,
    sortOrder,
    t,
  ]);

  const browseFiltersActive = Boolean(
    query.trim() ||
      labelFilter.trim() ||
      holderFilter.trim() ||
      ibanFilter.trim() ||
      bankFilter.trim() ||
      scopeFilter !== "all" ||
      statusFilter ||
      sortKey !== "label" ||
      sortOrder !== "asc",
  );

  const resetBrowseFilters = () => {
    clearListSearchQuery();
    setLabelFilter("");
    setHolderFilter("");
    setIbanFilter("");
    setBankFilter("");
    setScopeFilter("all");
    setStatusFilter("");
    setSortKey("label");
    setSortOrder("asc");
  };

  const openCreate = () => {
    setEditingId(null);
    setFormOpen(true);
  };
  useAreaCreateActionBridge("company.bankAccount", openCreate);

  const openEdit = (id: string) => {
    setEditingId(id);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
  };

  const editingAccount = editingId ? accounts.find((a) => a.id === editingId) : undefined;

  const mapErr = (code: string) => {
    const k = `company.banking.errors.${code}` as const;
    const translated = t(k);
    return translated === k ? code : translated;
  };

  const refreshFromProps = (next: CompanyBankAccountDTO[]) => setAccounts(next);

  const handleSetPrimary = (id: string) => {
    startTransition(async () => {
      const r = await setPrimaryForScope({ id });
      if (!r.ok) showPersistError(mapErr(r.error));
      else {
        const { loadCompanyBankingData } = await import("./actions");
        const data = await loadCompanyBankingData();
        if (!data.error) setAccounts(data.accounts);
        showPersistSuccess(t("company.banking.toast.primarySet"));
      }
    });
  };

  const handleToggleActive = (id: string, isActive: boolean) => {
    startTransition(async () => {
      const r = await setCompanyBankAccountActive({ id, is_active: !isActive });
      if (!r.ok) showPersistError(mapErr(r.error));
      else {
        const { loadCompanyBankingData } = await import("./actions");
        const data = await loadCompanyBankingData();
        if (!data.error) setAccounts(data.accounts);
        showPersistSuccess(t("company.banking.toast.activeToggled"));
      }
    });
  };

  const runDelete = (id: string, adjustHistoricalReferences: boolean) => {
    startTransition(async () => {
      const r = await deleteCompanyBankAccount({ id, adjustHistoricalReferences });
      if (!r.ok) showPersistError(mapErr(r.error));
      else {
        setAccounts((prev) => prev.filter((x) => x.id !== id));
        setCorrespondentsByAccountId((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        setHistoryActionId(null);
        showPersistSuccess(t("company.banking.toast.deleted"));
      }
    });
  };

  const handleDelete = (id: string) => {
    const usage = usageSummaries?.[id];
    const account = accounts.find((a) => a.id === id);
    const decision = historicalBankActionDecision(usage, account?.isActive ?? false);
    if (!usage || usage.canDelete) {
      runDelete(id, false);
      return;
    }
    if (decision.canDeleteWithAdjust || decision.canArchive) {
      setHistoryActionId(id);
      return;
    }
    showPersistError(mapErr("referencedCannotDeleteSnapshot"));
  };

  const handleArchive = (id: string) => {
    startTransition(async () => {
      const r = await setCompanyBankAccountActive({ id, is_active: false });
      if (!r.ok) showPersistError(mapErr(r.error));
      else {
        const { loadCompanyBankingData } = await import("./actions");
        const data = await loadCompanyBankingData();
        if (!data.error) setAccounts(data.accounts);
        setHistoryActionId(null);
        showPersistSuccess(t("company.banking.toast.archived"));
      }
    });
  };

  const historyAccount = historyActionId ? accounts.find((a) => a.id === historyActionId) : undefined;
  const historyDecision = historicalBankActionDecision(
    historyActionId ? usageSummaries?.[historyActionId] : undefined,
    historyAccount?.isActive ?? false,
  );

  const handleSort = (column: BankingSortKey, order: "asc" | "desc") => {
    setSortKey(column);
    setSortOrder(order);
  };

  const statusHint = useMemo(
    () => buildBankingPageStatusHint(bankingStatus, dropReadinessResult, t),
    [bankingStatus, dropReadinessResult, t],
  );

  const viewModeToggle = (
    <ButtonGroup>
      <Button
        type="button"
        size="sm"
        className={tapRow}
        variant={viewMode === "cards" ? "default" : "outline"}
        aria-pressed={viewMode === "cards"}
        onClick={() => setViewMode("cards")}
      >
        {t("company.banking.view.cards")}
      </Button>
      <Button
        type="button"
        size="sm"
        className={tapRow}
        variant={viewMode === "table" ? "default" : "outline"}
        aria-pressed={viewMode === "table"}
        onClick={() => setViewMode("table")}
      >
        {t("company.banking.view.table")}
      </Button>
    </ButtonGroup>
  );

  return (
    <>
      <ListBrowsePageFrame>
        <ListBrowsePageHeader
          showTitle={false}
          statusHint={statusHint ?? undefined}
          searchId="company-banking-search"
          searchValue={query}
          onSearchChange={() => {}}
          searchPlaceholder={`${t("company.banking.table.label")}, ${t("company.banking.table.iban")}…`}
          grow={false}
          filtersActive={browseFiltersActive}
          onResetFilters={resetBrowseFilters}
          toolbarEnd={
            <div className="flex flex-wrap items-center gap-2">
              {viewModeToggle}
              {pageHint ? (
                <ShellPageHintButton title={pageHint.title} body={pageHint.body} />
              ) : null}
              {viewMode === "table" ? (
                <ListTableColumnVisibility
                  columns={tableLayout.toggleableColumns}
                  visibility={tableLayout.visibility}
                  onVisibilityChange={(id, visible) =>
                    tableLayout.setColumnVisible(id as CompanyBankingBrowseColumnId, visible)
                  }
                />
              ) : null}
            </div>
          }
        />

        {viewMode === "table" ? (
          <>
            <ListBrowseTableSlot>
              <CompanyBankingBrowseTable
                accounts={filteredSorted}
                emptyMessage={t("company.banking.emptyState")}
                layout={tableLayout}
                scopeFilter={scopeFilter === "all" ? "" : scopeFilter}
                scopeFilterOptions={scopeFilterOptions}
                onScopeFilterChange={(value) => setScopeFilter((value || "all") as ScopeFilter)}
                statusFilter={statusFilter}
                statusFilterOptions={statusFilterOptions}
                onStatusFilterChange={setStatusFilter}
                sortKey={sortKey}
                sortOrder={sortOrder}
                onSort={handleSort}
                labelFilter={labelFilter}
                onLabelFilterChange={setLabelFilter}
                holderFilter={holderFilter}
                onHolderFilterChange={setHolderFilter}
                ibanFilter={ibanFilter}
                onIbanFilterChange={setIbanFilter}
                bankFilter={bankFilter}
                onBankFilterChange={setBankFilter}
                capabilitiesMap={capabilitiesMap}
                usageSummaries={usageSummaries}
                correspondentsByAccountId={correspondentsByAccountId}
                pending={pending}
                onEdit={openEdit}
                onSetPrimary={handleSetPrimary}
                onToggleActive={handleToggleActive}
                onDelete={handleDelete}
              />
            </ListBrowseTableSlot>
            <p className={LIST_TABLE_COUNT_FOOTER_CLASS}>
              {filteredSorted.length} / {accounts.length}
            </p>
          </>
        ) : accounts.length === 0 ? (
          <div className="ui-section-muted py-12 text-center">
            <p className="text-sm text-[var(--shell-text-muted)]">{t("company.banking.emptyState")}</p>
            <p className="mt-1 text-sm text-[var(--shell-text-muted)]">{t("company.banking.emptyStateHint")}</p>
          </div>
        ) : filteredSorted.length === 0 ? (
          <div className="ui-section-muted py-12 text-center">
            <p className="text-sm text-[var(--shell-text-muted)]">{t("company.banking.emptyState")}</p>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredSorted.map((a) => (
            <li key={a.id} className="ui-section-muted p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-[var(--shell-text-primary)]">{a.accountLabel}</div>
                  <div className="text-xs text-[var(--shell-text-muted)]">{t(scopeI18nKey(scopeOf(a)))}</div>
                </div>
                {!a.isActive ? (
                  <span className="ui-status ui-status--neutral">
                    {t("company.banking.badges.inactive")}
                  </span>
                ) : null}
              </div>
              <dl className="mt-3 space-y-1 text-sm text-[var(--shell-text-secondary)]">
                <div>{a.accountHolder}</div>
                <div className="font-mono text-xs">{a.iban}</div>
                {a.bic ? <div className="font-mono text-xs">{a.bic}</div> : null}
                <div>{a.bankName}</div>
              </dl>
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                {a.isPrimaryCompany ? (
                  <span className="bg-company-primary-soft text-company-primary rounded px-2 py-0.5">{t("company.banking.badges.primaryCompany")}</span>
                ) : null}
                {a.isPrimaryLegalEntity ? (
                  <span className="bg-company-primary-soft text-company-primary rounded px-2 py-0.5">{t("company.banking.badges.primaryLegalEntity")}</span>
                ) : null}
                {a.isPrimaryLocation ? (
                  <span className="bg-company-primary-soft text-company-primary rounded px-2 py-0.5">{t("company.banking.badges.primaryLocation")}</span>
                ) : null}
                {capabilitiesMap?.[a.id] ? (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {capabilitiesMap[a.id].canUseForCustomerDocuments ? (
                      <span className="ui-status ui-status--ok" title={t("company.banking.capabilities.customerDocsAllowed")}>
                        {t("company.banking.capabilities.customerDocsAllowed")}
                      </span>
                    ) : (
                      <span className="ui-status ui-status--warn" title={t("company.banking.capabilities.customerDocsBlocked")}>
                        {t("company.banking.capabilities.customerDocsBlocked")}
                      </span>
                    )}
                    {capabilitiesMap[a.id].canUseForVendorPayments ? (
                      <span className="ui-status ui-status--ok" title={t("company.banking.capabilities.vendorPaymentsAllowed")}>
                        {t("company.banking.capabilities.vendorPaymentsAllowed")}
                      </span>
                    ) : (
                      <span className="ui-status ui-status--warn" title={t("company.banking.capabilities.vendorPaymentsBlocked")}>
                        {t("company.banking.capabilities.vendorPaymentsBlocked")}
                      </span>
                    )}
                    {capabilitiesMap[a.id].supportsSepaDirectDebit ? (
                      <span className="ui-status ui-status--info" title={t("company.banking.capabilities.sepaDirectDebit")}>
                        SEPA DD
                      </span>
                    ) : null}
                    {capabilitiesMap[a.id].supportsSepaCreditTransfer ? (
                      <span className="ui-status ui-status--info" title={t("company.banking.capabilities.sepaCreditTransfer")}>
                        SEPA CT
                      </span>
                    ) : null}
                    {capabilitiesMap[a.id].exportProfileCode != null ? (
                      capabilitiesMap[a.id].exportProfileCode === "manual" ? (
                        <span className="ui-status ui-status--neutral" title={t("company.banking.capabilities.manual")}>
                          {t("company.banking.capabilities.manual")}
                        </span>
                      ) : (
                        <span className="ui-status ui-status--ok" title={t("company.banking.capabilities.exportProfileSet")}>
                          {t("company.banking.capabilities.exportProfileSet")}
                        </span>
                      )
                    ) : (
                      <span className="ui-status ui-status--neutral" title={t("company.banking.capabilities.noExportProfile")}>
                        {t("company.banking.capabilities.noExportProfile")}
                      </span>
                    )}
                  </div>
                ) : null}
              </div>
              {/* CBNV-05: Readiness-Zeile je Konto */}
              {readinessMap?.[a.id] ? (
                <div className="mt-2 flex flex-wrap gap-1.5 text-xs" title={[
                  readinessMap[a.id].customerDocuments.summaryLabelKey ? t(readinessMap[a.id].customerDocuments.summaryLabelKey as string) : null,
                  readinessMap[a.id].vendorPayments.summaryLabelKey ? t(readinessMap[a.id].vendorPayments.summaryLabelKey as string) : null,
                  readinessMap[a.id].sepaCreditTransfer.summaryLabelKey ? t(readinessMap[a.id].sepaCreditTransfer.summaryLabelKey as string) : null,
                  readinessMap[a.id].sepaDirectDebit.summaryLabelKey ? t(readinessMap[a.id].sepaDirectDebit.summaryLabelKey as string) : null,
                  readinessMap[a.id].exportProfile.summaryLabelKey ? t(readinessMap[a.id].exportProfile.summaryLabelKey as string) : null,
                ].filter(Boolean).join(" · ")}>
                  <span className={readinessMap[a.id].customerDocuments.status === "ready" ? "text-[var(--status-ok-fg)]" : readinessMap[a.id].customerDocuments.status === "warning" ? "text-[var(--status-warn-fg)]" : "text-[var(--shell-text-muted)]"}>{t("company.banking.readiness.badges.customerDocuments")}</span>
                  <span className={readinessMap[a.id].vendorPayments.status === "ready" ? "text-[var(--status-ok-fg)]" : "text-[var(--shell-text-muted)]"}>{t("company.banking.readiness.badges.vendorPayments")}</span>
                  <span className={readinessMap[a.id].sepaCreditTransfer.status === "ready" ? "text-[var(--status-ok-fg)]" : "text-[var(--shell-text-muted)]"}>{t("company.banking.readiness.badges.sepaCreditTransfer")}</span>
                  <span className={readinessMap[a.id].sepaDirectDebit.status === "ready" ? "text-[var(--status-ok-fg)]" : readinessMap[a.id].sepaDirectDebit.status === "blocked" ? "text-[var(--status-warn-fg)]" : "text-[var(--shell-text-muted)]"}>{t("company.banking.readiness.badges.sepaDirectDebit")}</span>
                  <span className={readinessMap[a.id].exportProfile.status === "ready" ? "text-[var(--status-ok-fg)]" : readinessMap[a.id].exportProfile.status === "warning" ? "text-[var(--status-warn-fg)]" : "text-[var(--shell-text-muted)]"}>{t("company.banking.readiness.badges.exportProfile")}</span>
                </div>
              ) : null}
              {/* CBUT-04: Live / Historie / Gesamt – clear split */}
              {usageSummaries?.[a.id] ? (
                <div
                  className="mt-2 space-y-1"
                  title={[
                    usageSummaries[a.id].buckets.brandingLive > 0 ? `${t("company.banking.usage.branding")} ${t("company.banking.usage.live")}: ${usageSummaries[a.id].buckets.brandingLive}` : "",
                    usageSummaries[a.id].buckets.templateLive > 0 ? `${t("company.banking.usage.templates")} ${t("company.banking.usage.live")}: ${usageSummaries[a.id].buckets.templateLive}` : "",
                    usageSummaries[a.id].buckets.invoiceLive > 0 ? `${t("company.banking.usage.invoices")} ${t("company.banking.usage.live")}: ${usageSummaries[a.id].buckets.invoiceLive}` : "",
                    usageSummaries[a.id].buckets.offerLive > 0 ? `${t("company.banking.usage.offers")} ${t("company.banking.usage.live")}: ${usageSummaries[a.id].buckets.offerLive}` : "",
                    usageSummaries[a.id].buckets.invoiceSnapshot > 0 ? `${t("company.banking.usage.invoices")} ${t("company.banking.usage.history")}: ${usageSummaries[a.id].buckets.invoiceSnapshot}` : "",
                    usageSummaries[a.id].buckets.offerSnapshot > 0 ? `${t("company.banking.usage.offers")} ${t("company.banking.usage.history")}: ${usageSummaries[a.id].buckets.offerSnapshot}` : "",
                    usageSummaries[a.id].buckets.vendorPaymentRunsLive > 0 ? `${t("company.banking.usage.vendorPaymentRuns")} ${t("company.banking.usage.live")}: ${usageSummaries[a.id].buckets.vendorPaymentRunsLive}` : "",
                    usageSummaries[a.id].buckets.vendorPaymentRunsSnapshot > 0 ? `${t("company.banking.usage.vendorPaymentRuns")} ${t("company.banking.usage.history")}: ${usageSummaries[a.id].buckets.vendorPaymentRunsSnapshot}` : "",
                    (usageSummaries[a.id].buckets.vendorPaymentRunsFinalized ?? 0) > 0 ? `${t("company.banking.usage.vendorPaymentRunsFinalized")}: ${usageSummaries[a.id].buckets.vendorPaymentRunsFinalized}` : "",
                    (usageSummaries[a.id].buckets.vendorPaymentRunsNonFinalized ?? 0) > 0 ? `${t("company.banking.usage.vendorPaymentRunsNonFinalized")}: ${usageSummaries[a.id].buckets.vendorPaymentRunsNonFinalized}` : "",
                    (usageSummaries[a.id].buckets.vendorPaymentRunExportsLive + usageSummaries[a.id].buckets.vendorPaymentRunExportsSnapshot) > 0 ? `${t("company.banking.usage.vendorPaymentRunExports")}: ${usageSummaries[a.id].buckets.vendorPaymentRunExportsLive + usageSummaries[a.id].buckets.vendorPaymentRunExportsSnapshot}` : "",
                  ]
                    .filter(Boolean)
                    .join(" · ") || undefined}
                >
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    <span
                      className={`rounded px-1.5 py-0.5 ${usageSummaries[a.id].liveDirectCount > 0 ? "ui-status ui-status--ok" : "bg-[var(--color-neutral-100)] text-[var(--shell-text-muted)]"}`}
                      title={t("company.banking.usage.legendLive")}
                    >
                      {t("company.banking.usage.live")}: {usageSummaries[a.id].liveDirectCount}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 ${usageSummaries[a.id].snapshotFrozenCount > 0 ? "ui-status ui-status--warn" : "bg-[var(--color-neutral-100)] text-[var(--shell-text-muted)]"}`}
                      title={t("company.banking.usage.legendHistory")}
                    >
                      {t("company.banking.usage.history")}: {usageSummaries[a.id].snapshotFrozenCount}
                    </span>
                    <span className="rounded bg-[var(--color-neutral-100)] px-1.5 py-0.5 text-[var(--shell-text-secondary)]">
                      {t("company.banking.usage.total")}: {usageSummaries[a.id].totalCount}
                    </span>
                  </div>
                  {usageSummaries[a.id].liveDirectCount === 0 && usageSummaries[a.id].snapshotFrozenCount > 0 ? (
                    <p className="text-xs text-[var(--status-warn-fg)]">{t("company.banking.usage.onlyHistory")}</p>
                  ) : null}
                  <BankAccountLinkedCorrespondents
                    rows={correspondentsByAccountId[a.id]}
                    linkedLabel={t("company.banking.correspondent.linked")}
                  />
                </div>
              ) : (
                <BankAccountLinkedCorrespondents
                  rows={correspondentsByAccountId[a.id]}
                  linkedLabel={t("company.banking.correspondent.linked")}
                />
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="outline" size="sm" type="button" onClick={() => openEdit(a.id)} disabled={pending}>
                  {t("company.banking.actions.edit")}
                </Button>
                <button
                  type="button"
                  className="text-sm ui-link"
                  onClick={() => handleSetPrimary(a.id)}
                  disabled={pending || !a.isActive}
                >
                  {t("company.banking.actions.setPrimary")}
                </button>
                <button
                  type="button"
                  className="text-sm ui-link"
                  onClick={() => handleToggleActive(a.id, a.isActive)}
                  disabled={pending || (a.isActive && usageSummaries?.[a.id]?.canDeactivate === false)}
                >
                  {a.isActive ? t("company.banking.actions.deactivate") : t("company.banking.actions.activate")}
                </button>
                <button
                  type="button"
                  className="text-sm text-[var(--status-bad-fg)] hover:underline"
                  onClick={() => handleDelete(a.id)}
                  disabled={
                    pending ||
                    !(
                      !usageSummaries?.[a.id] ||
                      usageSummaries[a.id].canDelete ||
                      historicalBankActionDecision(usageSummaries[a.id], a.isActive).canDeleteWithAdjust ||
                      historicalBankActionDecision(usageSummaries[a.id], a.isActive).canArchive
                    )
                  }
                >
                  {t("company.banking.actions.delete")}
                </button>
              </div>
            </li>
          ))}
        </ul>
        )}
      </ListBrowsePageFrame>

      <AlertDialog open={historyActionId != null} onOpenChange={(open) => !open && setHistoryActionId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("company.banking.historyAction.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {historyDecision.blockedByVendorPayment
                ? t("company.banking.historyAction.vendorPaymentWarning")
                : t("company.banking.historyAction.warning")}
              {historyAccount ? ` ${historyAccount.accountLabel}` : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>{t("common.cancel")}</AlertDialogCancel>
            {historyDecision.canArchive ? (
              <AlertDialogAction
                disabled={pending}
                onClick={() => historyActionId && handleArchive(historyActionId)}
              >
                {t("company.banking.actions.archive")}
              </AlertDialogAction>
            ) : null}
            {historyDecision.canDeleteWithAdjust && historyActionId ? (
              <AlertDialogAction
                disabled={pending}
                onClick={() => runDelete(historyActionId, true)}
              >
                {t("company.banking.actions.deleteWithAdjust")}
              </AlertDialogAction>
            ) : null}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {formOpen ? (
        <BankAccountFormModal
          t={t}
          legalEntities={legalEntities}
          locations={locations}
          initial={editingAccount}
          initialCapabilities={editingAccount ? capabilitiesMap?.[editingAccount.id] : undefined}
          initialCorrespondents={
            editingAccount ? (correspondentsByAccountId[editingAccount.id] ?? []) : []
          }
          onClose={closeForm}
          onSaved={(list, nextCorrespondentsByAccountId) => {
            refreshFromProps(list);
            setCorrespondentsByAccountId(nextCorrespondentsByAccountId);
            closeForm();
            showPersistSuccess(t("company.banking.toast.saved"));
          }}
          onError={(err) => showPersistError(mapErr(err))}
        />
      ) : null}
    </>
  );
}

function BankAccountFormModal({
  t,
  legalEntities,
  locations,
  initial,
  initialCapabilities,
  initialCorrespondents,
  onClose,
  onSaved,
  onError,
}: {
  t: (k: string) => string;
  legalEntities: LegalEntityOpt[];
  locations: LocationOpt[];
  initial?: CompanyBankAccountDTO;
  initialCapabilities?: CompanyBankAccountCapabilities;
  initialCorrespondents?: CompanyBankCorrespondent[];
  onClose: () => void;
  onSaved: (list: CompanyBankAccountDTO[], correspondentsByAccountId: Record<string, CompanyBankCorrespondent[]>) => void;
  onError: (code: string) => void;
}) {
  const defaultCurrency = useDefaultCurrencyCode();
  const scopeInit: BankingScopeForm = initial ? scopeOf(initial) : "company";
  const [scope, setScope] = useState<BankingScopeForm>(scopeInit);
  const [legalEntityId, setLegalEntityId] = useState(initial?.legalEntityId ?? "");
  const [locationId, setLocationId] = useState(initial?.locationId ?? "");
  const [accountLabel, setAccountLabel] = useState(initial?.accountLabel ?? "");
  const [accountHolder, setAccountHolder] = useState(initial?.accountHolder ?? "");
  const [bankName, setBankName] = useState(initial?.bankName ?? "");
  const [iban, setIban] = useState(initial?.iban ?? "");
  const [bic, setBic] = useState(initial?.bic ?? "");
  const [currencyCode, setCurrencyCode] = useState(initial?.currencyCode ?? defaultCurrency);
  const [countryCode, setCountryCode] = useState(initial?.countryCode ?? "");
  const [accountPurpose, setAccountPurpose] = useState(initial?.accountPurpose ?? "");
  const [code, setCode] = useState(initial?.code ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [sortOrder, setSortOrder] = useState(String(initial?.sortOrder ?? 100));
  const [isActive, setIsActive] = useState(initial?.isActive !== false);
  const [setPrimary, setSetPrimary] = useState(false);
  const [canUseForCustomerDocuments, setCanUseForCustomerDocuments] = useState(initialCapabilities?.canUseForCustomerDocuments ?? true);
  const [canUseForVendorPayments, setCanUseForVendorPayments] = useState(initialCapabilities?.canUseForVendorPayments ?? false);
  const [supportsSepaCreditTransfer, setSupportsSepaCreditTransfer] = useState(initialCapabilities?.supportsSepaCreditTransfer ?? false);
  const [supportsSepaDirectDebit, setSupportsSepaDirectDebit] = useState(initialCapabilities?.supportsSepaDirectDebit ?? false);
  const [sepaCreditorId, setSepaCreditorId] = useState(initialCapabilities?.sepaCreditorId ?? "");
  const [exportProfileCode, setExportProfileCode] = useState<ExportProfileCode | "" | null>(initialCapabilities?.exportProfileCode ?? null);
  const [paymentReferenceRule, setPaymentReferenceRule] = useState<PaymentReferenceRule | "" | null>(initialCapabilities?.paymentReferenceRule ?? null);
  const [remittanceRule, setRemittanceRule] = useState<RemittanceRule | "" | null>(initialCapabilities?.remittanceRule ?? null);
  const [correspondents, setCorrespondents] = useState<CompanyBankCorrespondentInput[]>(
    (initialCorrespondents ?? []).map((c) => ({
      id: c.id,
      currency_code: c.currencyCode,
      bank_name: c.bankName,
      swift: c.swift,
      account_number: c.accountNumber,
    })),
  );
  const [pending, startTransition] = useTransition();

  const updateCorrespondentRow = (index: number, patch: Partial<CompanyBankCorrespondentInput>) => {
    setCorrespondents((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const removeCorrespondentRow = (index: number) => {
    setCorrespondents((prev) => prev.filter((_, i) => i !== index));
  };

  const exportProfileLabel = (code: ExportProfileCode) => {
    const m: Record<ExportProfileCode, string> = {
      camptix_standard: t("company.banking.capabilities.exportProfileCamptixStandard"),
      camptix_b2b: t("company.banking.capabilities.exportProfileCamptixB2b"),
      camptix_custom: t("company.banking.capabilities.exportProfileCamptixCustom"),
      manual: t("company.banking.capabilities.manual"),
    };
    return m[code];
  };
  const paymentRefLabel = (rule: PaymentReferenceRule) => {
    const m: Record<PaymentReferenceRule, string> = {
      invoice_number: t("company.banking.capabilities.paymentRefInvoiceNumber"),
      invoice_id: t("company.banking.capabilities.paymentRefInvoiceId"),
      custom: t("company.banking.capabilities.paymentRefCustom"),
      none: t("company.banking.capabilities.paymentRefNone"),
    };
    return m[rule];
  };
  const remittanceLabel = (rule: RemittanceRule) => {
    const m: Record<RemittanceRule, string> = {
      structured: t("company.banking.capabilities.remittanceStructured"),
      unstructured: t("company.banking.capabilities.remittanceUnstructured"),
      hybrid: t("company.banking.capabilities.remittanceHybrid"),
      none: t("company.banking.capabilities.remittanceNone"),
    };
    return m[rule];
  };

  const submit = () => {
    startTransition(async () => {
      const input: SaveCompanyBankAccountInput = {
        id: initial?.id,
        scope,
        legal_entity_id: scope === "company" ? null : legalEntityId || null,
        location_id: scope === "location" ? locationId || null : null,
        account_label: accountLabel,
        account_holder: accountHolder,
        bank_name: bankName,
        iban,
        bic: bic || null,
        currency_code: currencyCode,
        country_code: countryCode || null,
        account_purpose: accountPurpose || null,
        code: code || null,
        notes: notes || null,
        sort_order: parseInt(sortOrder, 10) || 100,
        is_active: isActive,
        set_as_primary_for_scope: setPrimary,
        capabilities: {
          can_use_for_customer_documents: canUseForCustomerDocuments,
          can_use_for_vendor_payments: canUseForVendorPayments,
          supports_sepa_credit_transfer: supportsSepaCreditTransfer,
          supports_sepa_direct_debit: supportsSepaDirectDebit,
          sepa_creditor_id: supportsSepaDirectDebit ? sepaCreditorId.trim() || null : null,
          export_profile_code: exportProfileCode ? exportProfileCode : null,
          payment_reference_rule: paymentReferenceRule ? paymentReferenceRule : null,
          remittance_rule: remittanceRule ? remittanceRule : null,
        },
        correspondents: correspondents,
      };
      const r = await saveCompanyBankAccount(input);
      if (!r.ok) {
        onError(r.error);
        return;
      }
      const { loadCompanyBankingData } = await import("./actions");
      const data = await loadCompanyBankingData();
      if (data.error) {
        onError(data.error);
        return;
      }
      onSaved(data.accounts, data.correspondentsByAccountId);
    });
  };

  const scopeLocked = !!initial;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className={formDialogContentClass}
        onClick={(e) => e.stopPropagation()}
      >
        <DialogHeader className="flex-row items-center justify-between gap-3 space-y-0">
          <DialogTitle>
            {initial ? t("company.banking.form.editTitle") : t("company.banking.form.createTitle")}
          </DialogTitle>
          <Button variant="outline" size="sm" onClick={onClose} disabled={pending}>
            {t("common.close")}
          </Button>
        </DialogHeader>
        <ModalDialogBody variant="form">
        <div className="space-y-4 text-sm">
          <Label className="block">
            <span className="ui-label">{t("company.banking.form.scope")}</span>
            <NativeSelect
              className="mt-1"
              value={scope}
              disabled={scopeLocked}
              onChange={(e) => setScope(e.target.value as BankingScopeForm)}
            >
              <option value="company">{t("company.banking.scope.company")}</option>
              <option value="legal_entity">{t("company.banking.scope.legalEntity")}</option>
              <option value="location">{t("company.banking.scope.location")}</option>
            </NativeSelect>
          </Label>

          {scope === "legal_entity" ? (
            <Label className="block">
              <span className="ui-label">{t("company.banking.form.legalEntity")}</span>
              <NativeSelect
                className="mt-1"
                value={legalEntityId}
                onChange={(e) => setLegalEntityId(e.target.value)}
                required
              >
                <option value="">{t("company.banking.form.selectPlaceholder")}</option>
                {legalEntities.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </NativeSelect>
            </Label>
          ) : null}

          {scope === "location" ? (
            <Label className="block">
              <span className="ui-label">{t("company.banking.form.location")}</span>
              <NativeSelect
                className="mt-1"
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
                required
              >
                <option value="">{t("company.banking.form.selectPlaceholder")}</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </NativeSelect>
            </Label>
          ) : null}

          <Label className="block">
            <span className="ui-label">{t("company.banking.form.accountLabel")}</span>
            <input className="mt-1 ui-input" value={accountLabel} onChange={(e) => setAccountLabel(e.target.value)} required />
          </Label>
          <Label className="block">
            <span className="ui-label">{t("company.banking.form.accountHolder")}</span>
            <input className="mt-1 ui-input" value={accountHolder} onChange={(e) => setAccountHolder(e.target.value)} required />
          </Label>
          <Label className="block">
            <span className="ui-label">{t("company.banking.form.bankName")}</span>
            <input className="mt-1 ui-input" value={bankName} onChange={(e) => setBankName(e.target.value)} required />
          </Label>
          <Label className="block">
            <span className="ui-label">{t("company.banking.form.iban")}</span>
            <input className="mt-1 ui-input font-mono" value={iban} onChange={(e) => setIban(e.target.value)} required />
          </Label>
          <Label className="block">
            <span className="ui-label">{t("company.banking.form.bic")}</span>
            <input className="mt-1 ui-input font-mono" value={bic} onChange={(e) => setBic(e.target.value)} />
          </Label>
          <Label className="block">
            <span className="ui-label">{t("company.banking.form.currency")}</span>
            <CurrencyCombobox
              value={currencyCode}
              onChange={setCurrencyCode}
              className="mt-1 w-full"
            />
          </Label>

          <div className="mt-4 space-y-3 border-t border-[var(--shell-border-subtle)] pt-4">
            <h3 className="text-lg font-semibold text-[var(--shell-text-primary)]">{t("company.banking.correspondent.section")}</h3>
            {correspondents.map((row, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-2">
                <CurrencyCombobox
                  value={row.currency_code}
                  onChange={(v) => updateCorrespondentRow(i, { currency_code: v })}
                  className="w-full"
                />
                <input
                  className="ui-input"
                  value={row.bank_name}
                  onChange={(e) => updateCorrespondentRow(i, { bank_name: e.target.value })}
                  placeholder={t("company.banking.correspondent.bankName")}
                />
                <input
                  className="ui-input font-mono"
                  value={row.swift}
                  onChange={(e) => updateCorrespondentRow(i, { swift: e.target.value })}
                  placeholder={t("company.banking.correspondent.swift")}
                />
                <input
                  className="ui-input font-mono"
                  value={row.account_number}
                  onChange={(e) => updateCorrespondentRow(i, { account_number: e.target.value })}
                  placeholder={t("company.banking.correspondent.accountNumber")}
                />
                <Button type="button" variant="outline" onClick={() => removeCorrespondentRow(i)}>
                  {t("company.banking.correspondent.remove")}
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setCorrespondents((p) => [
                  ...p,
                  { currency_code: "EUR", bank_name: "", swift: "", account_number: "" },
                ])
              }
            >
              {t("company.banking.correspondent.add")}
            </Button>
          </div>

          <Label className="block">
            <span className="ui-label">{t("company.banking.form.countryCode")}</span>
            <input className="mt-1 ui-input" value={countryCode} onChange={(e) => setCountryCode(e.target.value)} />
          </Label>
          <Label className="block">
            <span className="ui-label">{t("company.banking.form.purpose")}</span>
            <input className="mt-1 ui-input" value={accountPurpose} onChange={(e) => setAccountPurpose(e.target.value)} />
          </Label>
          <Label className="block">
            <span className="ui-label">{t("company.banking.form.code")}</span>
            <input className="mt-1 ui-input" value={code} onChange={(e) => setCode(e.target.value)} />
          </Label>
          <Label className="block">
            <span className="ui-label">{t("company.banking.form.sortOrder")}</span>
            <input className="mt-1 ui-input" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
          </Label>
          <Label className="block">
            <span className="ui-label">{t("company.banking.form.notes")}</span>
            <textarea className="mt-1 ui-input" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </Label>
          <Label className="flex items-center gap-2">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            {t("company.banking.form.active")}
          </Label>
          <Label className="flex items-center gap-2">
            <input type="checkbox" checked={setPrimary} onChange={(e) => setSetPrimary(e.target.checked)} />
            {t("company.banking.form.setPrimary")}
          </Label>

          <div className="mt-4 space-y-3 border-t border-[var(--shell-border-subtle)] pt-4">
            <h3 className="text-lg font-semibold text-[var(--shell-text-primary)]">{t("company.banking.form.capabilitiesSection")}</h3>
            <p className="text-sm text-[var(--shell-text-muted)]">{t("company.banking.capabilities.preparedNoActiveExport")}</p>
            <Label className="flex items-center gap-2">
              <input type="checkbox" checked={canUseForCustomerDocuments} onChange={(e) => setCanUseForCustomerDocuments(e.target.checked)} />
              {t("company.banking.capabilities.canUseForCustomerDocuments")}
            </Label>
            <Label className="flex items-center gap-2">
              <input type="checkbox" checked={canUseForVendorPayments} onChange={(e) => setCanUseForVendorPayments(e.target.checked)} />
              {t("company.banking.capabilities.canUseForVendorPayments")}
            </Label>
            <Label className="flex items-center gap-2">
              <input type="checkbox" checked={supportsSepaCreditTransfer} onChange={(e) => setSupportsSepaCreditTransfer(e.target.checked)} />
              {t("company.banking.capabilities.supportsSepaCreditTransfer")}
            </Label>
            <Label className="flex items-center gap-2">
              <input type="checkbox" checked={supportsSepaDirectDebit} onChange={(e) => setSupportsSepaDirectDebit(e.target.checked)} />
              {t("company.banking.capabilities.supportsSepaDirectDebit")}
            </Label>
            {supportsSepaDirectDebit ? (
              <Label className="block">
                <span className="ui-label">{t("company.banking.capabilities.sepaCreditorId")}</span>
                <input className="ui-input mt-1 font-mono text-sm" value={sepaCreditorId} onChange={(e) => setSepaCreditorId(e.target.value)} placeholder="DE98ZZZ09999999999" />
              </Label>
            ) : (
              <p className="text-xs text-[var(--shell-text-muted)]">{t("company.banking.capabilities.sepaCreditorIdDisabledHint")}</p>
            )}
            <Label className="block">
              <span className="ui-label">{t("company.banking.capabilities.exportProfileCode")}</span>
              <NativeSelect
                className="mt-1"
                value={exportProfileCode ?? ""}
                onChange={(e) => setExportProfileCode((e.target.value || null) as ExportProfileCode | null)}
              >
                <option value="">{t("company.banking.capabilities.noExportProfile")}</option>
                {EXPORT_PROFILE_CODES.map((c) => (
                  <option key={c} value={c}>
                    {exportProfileLabel(c)}
                  </option>
                ))}
              </NativeSelect>
            </Label>
            <Label className="block">
              <span className="ui-label">{t("company.banking.capabilities.paymentReferenceRule")}</span>
              <NativeSelect
                className="mt-1"
                value={paymentReferenceRule ?? ""}
                onChange={(e) => setPaymentReferenceRule((e.target.value || null) as PaymentReferenceRule | null)}
              >
                <option value="">—</option>
                {PAYMENT_REFERENCE_RULES.map((r) => (
                  <option key={r} value={r}>
                    {paymentRefLabel(r)}
                  </option>
                ))}
              </NativeSelect>
            </Label>
            <Label className="block">
              <span className="ui-label">{t("company.banking.capabilities.remittanceRule")}</span>
              <NativeSelect
                className="mt-1"
                value={remittanceRule ?? ""}
                onChange={(e) => setRemittanceRule((e.target.value || null) as RemittanceRule | null)}
              >
                <option value="">—</option>
                {REMITTANCE_RULES.map((r) => (
                  <option key={r} value={r}>
                    {remittanceLabel(r)}
                  </option>
                ))}
              </NativeSelect>
            </Label>
          </div>
        </div>
        </ModalDialogBody>
        <DialogFooter className={formDialogFooterClass}>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            {t("common.cancel")}
          </Button>
          <Button variant="default" onClick={submit} disabled={pending}>
            {t("company.banking.form.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
