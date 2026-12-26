"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import Link from "next/link";
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { createClient as createSupabaseClient } from "@/lib/database/browser";
import { useI18n } from "@/i18n/I18nProvider";
import { useSaveFeedback } from "@/components/save-state";
import { CardContentSkeleton } from "@/components/ui/loading-skeletons";
import { CompanyFormField, CompanyPageMain } from "@/components/company/CompanyPage";
import {
  LegalEntitiesBrowseTable,
  type LegalEntityBrowseColumnId,
} from "@/components/company/LegalEntitiesBrowseTable";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { useAreaCreateActionBridge } from "@/components/shell/AreaCreateContext";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import { NativeSelect } from "@/components/ui/native-select";
import { useLegalEntitiesBrowseLayout } from "@/lib/company/use-legal-entities-browse-layout";
import { buildDistinctFilterOptions } from "@/lib/ui/build-distinct-filter-options";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { formDialogContentClass } from "@/lib/ui/dialog-form-patterns";
import { Routes } from "@/lib/routes";
import { EntityNotesPanel } from "@/components/notes/EntityNotesPanel";
import { buildLegalEntityFormPayload } from "@/lib/company/legal-entity-form-payload";
import { promoteLegalEntityToPrimary } from "./actions";

export type LegalEntity = {
  id: string;
  tenant_id?: string;
  name: string;
  country: string;
  legal_form_code: string | null;
  legal_form_other: string | null;
  is_primary: boolean;
  registration_no: string | null;
  tax_no: string | null;
  vat_id: string | null;
  address_street: string | null;
  address_zip: string | null;
  address_city: string | null;
  address_country: string | null;
  payroll_provider: string | null;
  payroll_provider_contact: string | null;
  is_active: boolean;
  notes: string | null;
};

export type LegalFormCatalogItem = { country_code: string; code: string; label_i18n: Record<string, string> };

function EntityForm({
  entity,
  onSubmit,
  onCancel,
  t,
  legalForms,
  locale,
}: {
  entity?: LegalEntity;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
  t: (key: string) => string;
  legalForms: LegalFormCatalogItem[];
  locale: string;
}) {
  const country = entity?.country ?? "DE";
  const [countryCode, setCountryCode] = useState(country);
  const useOtherInitial = entity?.legal_form_other != null && entity.legal_form_other.trim() !== "";
  const [legalFormCode, setLegalFormCode] = useState(useOtherInitial ? "__other__" : (entity?.legal_form_code ?? ""));
  const lang = locale.startsWith("de")
    ? "de"
    : locale.startsWith("en")
      ? "en"
      : locale.startsWith("fr")
        ? "fr"
        : locale.startsWith("es")
          ? "es"
          : locale.startsWith("it")
            ? "it"
            : locale.startsWith("nl")
              ? "nl"
              : locale.startsWith("pl")
                ? "pl"
                : locale.startsWith("ru")
                  ? "ru"
                  : "en";
  const filteredForms = legalForms.filter((f) => f.country_code === countryCode);

  return (
    <form onSubmit={onSubmit} className="ui-form-grid">
      {entity ? <input type="hidden" name="_id" value={entity.id} /> : null}
      <CompanyFormField
        label={t("company.legalEntities.fields.name")}
        htmlFor="le-name"
        span={2}
      >
        <Input
          id="le-name"
          className="h-10"
          name="name"
          defaultValue={entity?.name ?? ""}
          required
        />
      </CompanyFormField>
      <CompanyFormField label={t("company.legalEntities.fields.country")} htmlFor="le-country">
        <Input
          id="le-country"
          className="h-10"
          name="country"
          value={countryCode}
          onChange={(e) => {
            setCountryCode(e.target.value.toUpperCase());
            setLegalFormCode("");
          }}
        />
      </CompanyFormField>
      <CompanyFormField label={t("company.legalForm.title")} htmlFor="le-legal-form">
        <NativeSelect
          className="h-10 w-full"
          id="le-legal-form"
          name="legal_form_code"
          value={legalFormCode}
          onChange={(e) => setLegalFormCode(e.target.value)}
        >
          <option value="">—</option>
          {filteredForms.map((f) => (
            <option key={f.code} value={f.code}>
              {(f.label_i18n as Record<string, string>)[lang] ?? f.code}
            </option>
          ))}
          <option value="__other__">{t("company.legalForm.other")}</option>
        </NativeSelect>
      </CompanyFormField>
      {legalFormCode === "__other__" ? (
        <CompanyFormField
          label={t("company.legalForm.otherPlaceholder")}
          htmlFor="le-legal-form-other"
          span={2}
        >
          <Input
            id="le-legal-form-other"
            className="h-10"
            name="legal_form_other"
            defaultValue={entity?.legal_form_other ?? ""}
            placeholder={t("company.legalForm.otherPlaceholder")}
          />
        </CompanyFormField>
      ) : null}
      <div className="space-y-1 md:col-span-2">
        <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">
          {t("company.legalEntities.registeredAddressSectionTitle")}
        </h3>
        <p className="text-sm text-muted-foreground">{t("company.legalEntities.registeredAddressHint")}</p>
      </div>
      <CompanyFormField label={t("company.legalEntities.fields.registrationNo")} htmlFor="le-reg">
        <Input id="le-reg" className="h-10" name="registration_no" defaultValue={entity?.registration_no ?? ""} />
      </CompanyFormField>
      <CompanyFormField label={t("company.legalEntities.fields.taxNumber")} htmlFor="le-tax">
        <Input id="le-tax" className="h-10" name="tax_no" defaultValue={entity?.tax_no ?? ""} />
      </CompanyFormField>
      <CompanyFormField label={t("company.legalEntities.fields.vatId")} htmlFor="le-vat">
        <Input id="le-vat" className="h-10" name="vat_id" defaultValue={entity?.vat_id ?? ""} />
      </CompanyFormField>
      <CompanyFormField label={t("company.legalEntities.fields.street")} htmlFor="le-street" span={2}>
        <Input id="le-street" className="h-10" name="address_street" defaultValue={entity?.address_street ?? ""} />
      </CompanyFormField>
      <CompanyFormField label={t("company.legalEntities.fields.postalCode")} htmlFor="le-zip">
        <Input id="le-zip" className="h-10" name="address_zip" defaultValue={entity?.address_zip ?? ""} />
      </CompanyFormField>
      <CompanyFormField label={t("company.legalEntities.fields.city")} htmlFor="le-city">
        <Input id="le-city" className="h-10" name="address_city" defaultValue={entity?.address_city ?? ""} />
      </CompanyFormField>
      <p className="ui-theme-hint-panel-body ui-surface-muted rounded-lg px-3 py-2 text-sm md:col-span-2">
        {t("company.legalEntities.fields.bankCentralHint")}
      </p>
      <label className="flex items-center gap-2 text-sm md:col-span-2">
        <input
          type="checkbox"
          name="is_active"
          defaultChecked={entity?.is_active ?? true}
          className="size-4 rounded-md border-input"
        />
        <span>{t("company.legalEntities.fields.active")}</span>
      </label>
      <div className="flex flex-wrap items-center gap-2 md:col-span-2">
        <Button variant="default" size="sm" type="submit">
          {entity ? t("common.save") : t("common.create")}
        </Button>
        <Button variant="outline" size="sm" type="button" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
      </div>
    </form>
  );
}

export function CompanyLegalEntitiesClient({ tenantId }: { tenantId: string }) {
  const { t, locale } = useI18n();
  const { showPersistSuccess, showPersistError } = useSaveFeedback();
  const [entities, setEntities] = useState<LegalEntity[]>([]);
  const [legalForms, setLegalForms] = useState<LegalFormCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [editingEntity, setEditingEntity] = useState<LegalEntity | null>(null);
  const [showForm, setShowForm] = useState(false);
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [nameFilter, setNameFilter] = useState("");
  const [countryFilter, setCountryFilter] = useState("");
  const [registrationFilter, setRegistrationFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const tableLayout = useLegalEntitiesBrowseLayout();
  useAreaCreateActionBridge("company.legalEntity", () => setShowForm(true));
  const supabaseRef = useRef<ReturnType<typeof createSupabaseClient> | null>(null);

  const load = useCallback(async () => {
    const supabase = supabaseRef.current;
    if (!supabase) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("hr_core_legal_entities")
      .select(
        "id, tenant_id, name, country, legal_form_code, legal_form_other, is_primary, registration_no, tax_no, vat_id, address_street, address_zip, address_city, address_country, payroll_provider, payroll_provider_contact, is_active, notes",
      )
      .order("name");
    if (error) showPersistError(error.message);
    else setEntities(data ?? []);
    setLoading(false);
  }, [showPersistError]);

  useEffect(() => {
    supabaseRef.current = createSupabaseClient();
    void load();
  }, [load]);

  useEffect(() => {
    const supabase = supabaseRef.current;
    if (!supabase) return;
    supabase
      .schema("core")
      .from("legal_form_catalog")
      .select("country_code, code, label_i18n")
      .eq("is_active", true)
      .order("sort_order")
      .then(({ data }) => setLegalForms((data as LegalFormCatalogItem[]) ?? []));
  }, []);

  const statusFilterOptions = useMemo(
    () => [
      { value: "", label: t("common.all") },
      { value: "active", label: t("common.active") },
      { value: "inactive", label: t("common.inactive") },
    ],
    [t],
  );

  const countryFilterOptions = useMemo(
    () => buildDistinctFilterOptions(
      entities.map((e) => e.country),
      t("common.all"),
    ),
    [entities, t],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const nameQ = nameFilter.trim().toLowerCase();
    const registrationQ = registrationFilter.trim().toLowerCase();
    return entities
      .filter((row) => {
        if (statusFilter === "active" && !row.is_active) return false;
        if (statusFilter === "inactive" && row.is_active) return false;
        if (countryFilter && row.country !== countryFilter) return false;
        if (nameQ && !row.name.toLowerCase().includes(nameQ)) return false;
        if (registrationQ && !(row.registration_no ?? "").toLowerCase().includes(registrationQ)) return false;
        if (!q) return true;
        const hay = [
          row.name,
          row.country,
          row.registration_no,
          row.vat_id,
          row.tax_no,
          row.address_city,
          row.legal_form_other,
          row.legal_form_code,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  }, [entities, query, nameFilter, countryFilter, registrationFilter, statusFilter]);

  const browseFiltersActive = Boolean(
    query.trim() || nameFilter.trim() || countryFilter || registrationFilter.trim() || statusFilter,
  );

  const resetBrowseFilters = () => {
    clearListSearchQuery();
    setNameFilter("");
    setCountryFilter("");
    setRegistrationFilter("");
    setStatusFilter("");
  };

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    const supabase = supabaseRef.current;
    if (!supabase) return;
    e.preventDefault();
    setPending(true);
    const form = e.currentTarget;
    const { editId, payload } = buildLegalEntityFormPayload(new FormData(form));
    if (editId) {
      const { error } = await supabase.from("hr_core_legal_entities").update(payload).eq("id", editId);
      if (error) {
        showPersistError(error.message);
        setPending(false);
        return;
      }
      showPersistSuccess(t("common.saved"));
      setEditingEntity(null);
    } else {
      payload.tenant_id = tenantId;
      const { error } = await supabase.from("hr_core_legal_entities").insert(payload);
      if (error) {
        showPersistError(error.message);
        setPending(false);
        return;
      }
      showPersistSuccess(t("common.created"));
      setShowForm(false);
    }
    await load();
    setPending(false);
  }

  async function handleDelete(id: string) {
    const supabase = supabaseRef.current;
    if (!supabase) return;
    const target = entities.find((e) => e.id === id);
    if (target?.is_primary) {
      showPersistError(t("company.legalEntities.cannotDeletePrimary"));
      return;
    }
    if (!confirm(t("company.legalEntities.confirmDelete"))) return;
    setPending(true);
    const { error } = await supabase.from("hr_core_legal_entities").delete().eq("id", id);
    if (error) showPersistError(error.message);
    else {
      showPersistSuccess(t("common.deleted"));
      await load();
    }
    setPending(false);
  }

  async function handlePromote(id: string) {
    if (!confirm(t("company.legalEntities.confirmPromote"))) return;
    setPending(true);
    const result = await promoteLegalEntityToPrimary(id);
    if (!result.ok) {
      showPersistError(result.error === "TENANT_NOT_SET" ? t("errors.codes.TENANT_NOT_SET") : result.error);
      setPending(false);
      return;
    }
    showPersistSuccess(t("company.legalEntities.promoted"));
    await load();
    setPending(false);
  }

  return (
    <CompanyPageMain className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <ListBrowsePageFrame>
          <ListBrowsePageHeader
            title={t("company.legalEntities.table.sectionTitle")}
            description={t("company.legalEntities.separationFromLocationsIntro")}
            searchId="company-legal-entities-search"
            searchValue={query}
            onSearchChange={() => {}}
            searchPlaceholder={`${t("company.legalEntities.fields.name")}, ${t("company.legalEntities.fields.registrationNo")}…`}
            grow={false}
            filtersActive={browseFiltersActive}
            onResetFilters={resetBrowseFilters}
            toolbarEnd={
              <ListTableColumnVisibility
                columns={tableLayout.toggleableColumns}
                visibility={tableLayout.visibility}
                onVisibilityChange={(id, visible) =>
                  tableLayout.setColumnVisible(id as LegalEntityBrowseColumnId, visible)
                }
              />
            }
          />

          {loading ? (
            <div className="space-y-3">
              <CardContentSkeleton />
              <CardContentSkeleton />
            </div>
          ) : (
            <ListBrowseTableSlot>
              <LegalEntitiesBrowseTable
                entities={filtered}
                legalForms={legalForms}
                locale={locale}
                emptyMessage={t("company.legalEntities.noEntities")}
                layout={tableLayout}
                nameFilter={nameFilter}
                onNameFilterChange={setNameFilter}
                countryFilter={countryFilter}
                countryFilterOptions={countryFilterOptions}
                onCountryFilterChange={setCountryFilter}
                registrationFilter={registrationFilter}
                onRegistrationFilterChange={setRegistrationFilter}
                statusFilter={statusFilter}
                statusFilterOptions={statusFilterOptions}
                onStatusFilterChange={setStatusFilter}
                pending={pending}
                onEdit={(entity) => {
                  if (entity.is_primary) return;
                  setEditingEntity(entity);
                }}
                onDelete={handleDelete}
                onPromote={handlePromote}
              />
            </ListBrowseTableSlot>
          )}

          <div className={`${LIST_TABLE_COUNT_FOOTER_CLASS} flex shrink-0 flex-wrap items-center justify-between gap-2`}>
            <span>
              {filtered.length} / {entities.length}
            </span>
            <Link href={Routes.company.locations} className="ui-link">
              {t("company.legalEntities.linkToAddressesAndLocations")}
            </Link>
          </div>
        </ListBrowsePageFrame>
      </div>

      {showForm ? (
        <Dialog open onOpenChange={(open) => !open && setShowForm(false)}>
          <DialogContent className={formDialogContentClass} onClick={(e) => e.stopPropagation()}>
            <DialogHeader className="flex-row items-center justify-between gap-3 space-y-0">
              <DialogTitle>{t("company.legalEntities.newEntity")}</DialogTitle>
              <Button variant="outline" size="sm" onClick={() => setShowForm(false)} disabled={pending}>
                {t("common.close")}
              </Button>
            </DialogHeader>
            <ModalDialogBody variant="form">
              <EntityForm
                onSubmit={handleSubmit}
                onCancel={() => setShowForm(false)}
                t={t}
                legalForms={legalForms}
                locale={locale}
              />
            </ModalDialogBody>
          </DialogContent>
        </Dialog>
      ) : null}

      {editingEntity && !editingEntity.is_primary ? (
        <Dialog open onOpenChange={(open) => !open && setEditingEntity(null)}>
          <DialogContent className={formDialogContentClass} onClick={(e) => e.stopPropagation()}>
            <DialogHeader className="flex-row items-center justify-between gap-3 space-y-0">
              <DialogTitle>{t("common.edit")}</DialogTitle>
              <Button variant="outline" size="sm" onClick={() => setEditingEntity(null)} disabled={pending}>
                {t("common.close")}
              </Button>
            </DialogHeader>
            <ModalDialogBody variant="form">
            <EntityForm
              entity={editingEntity}
              onSubmit={handleSubmit}
              onCancel={() => setEditingEntity(null)}
              t={t}
              legalForms={legalForms}
              locale={locale}
            />
            <div className="mt-4">
              <EntityNotesPanel entityType="legal_entity" entityId={editingEntity.id} />
            </div>
            </ModalDialogBody>
          </DialogContent>
        </Dialog>
      ) : null}
    </CompanyPageMain>
  );
}
