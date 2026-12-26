"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient as createSupabaseClient } from "@/lib/database/browser";
import { useT } from "@/i18n/useT";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { BrowseHeaderPrimaryButton } from "@/components/ui/browse-header-primary-button";
import { Button } from "@/components/ui/button";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { TableSkeleton } from "@/components/ui/loading-skeletons";
import { HrContractTypesBrowseTable } from "./HrContractTypesBrowseTable";
import { HrContractTypesFormDialog } from "./HrContractTypesFormDialog";
import {
  EMPTY_HR_CONTRACT_TYPE,
  HR_CONTRACT_TYPES_BASE,
  type HrContractType,
  type HrContractTypeFormData,
} from "./types";

export function HrContractTypesListClient() {
  const t = useT();
  const BASE = HR_CONTRACT_TYPES_BASE;

  const [contractTypes, setContractTypes] = useState<HrContractType[]>([]);
  const [loading, setLoading] = useState(true);
  const [initializing, setInitializing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: "ok" | "error"; msg: string } | null>(null);
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [categoryFilter, setCategoryFilter] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<HrContractTypeFormData>(EMPTY_HR_CONTRACT_TYPE);

  const supabaseRef = useRef<ReturnType<typeof createSupabaseClient> | null>(null);

  const loadContractTypes = useCallback(async () => {
    const supabase = supabaseRef.current;
    if (!supabase) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("hr_core_contract_types")
      .select("*")
      .order("category")
      .order("name");
    if (error) {
      setBanner({ type: "error", msg: error.message });
    } else {
      setContractTypes(data ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    supabaseRef.current = createSupabaseClient();
    void loadContractTypes();
  }, [loadContractTypes]);

  const categoryFilterOptions = useMemo(
    () => [
      { value: "", label: t("common.all") },
      { value: "STANDARD", label: t(`${BASE}.options.category.STANDARD`) },
      { value: "STUDENT", label: t(`${BASE}.options.category.STUDENT`) },
      { value: "TRAINEE", label: t(`${BASE}.options.category.TRAINEE`) },
      { value: "EXTERNAL", label: t(`${BASE}.options.category.EXTERNAL`) },
    ],
    [t, BASE],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return contractTypes.filter((ct) => {
      if (categoryFilter && ct.category !== categoryFilter) return false;
      if (!q) return true;
      const hay = [ct.code, ct.name, ct.description].filter(Boolean).join(" ").toLowerCase();
      return hay.includes(q);
    });
  }, [contractTypes, query, categoryFilter]);

  const browseFiltersActive = Boolean(query.trim() || categoryFilter);

  const resetBrowseFilters = () => {
    clearListSearchQuery();
    setCategoryFilter("");
  };

  async function initializeDefaults() {
    const supabase = supabaseRef.current;
    if (!supabase) return;
    setInitializing(true);
    const { error } = await supabase.rpc("seed_default_contract_types");
    if (error) {
      setBanner({ type: "error", msg: error.message });
    } else {
      setBanner({ type: "ok", msg: t(`${BASE}.banner.defaultsCreated`) });
      await loadContractTypes();
    }
    setInitializing(false);
    setTimeout(() => setBanner(null), 4000);
  }

  function openCreate() {
    setFormMode("create");
    setEditingId(null);
    setFormData({ ...EMPTY_HR_CONTRACT_TYPE });
    setFormOpen(true);
  }

  function openEdit(ct: HrContractType) {
    setFormMode("edit");
    setEditingId(ct.id);
    setFormData({ ...ct });
    setFormOpen(true);
  }

  async function saveContractType() {
    const supabase = supabaseRef.current;
    if (!supabase) return;
    if (!formData.code || !formData.name) {
      setBanner({ type: "error", msg: t(`${BASE}.banner.codeNameRequired`) });
      setTimeout(() => setBanner(null), 4000);
      return;
    }
    setSaving(true);
    if (formMode === "create") {
      const { data: tenantId } = await supabase.rpc("current_tenant_id");
      const { error } = await supabase.from("hr_core_contract_types").insert({
        tenant_id: tenantId,
        ...formData,
        is_system: false,
      });
      if (error) {
        setBanner({ type: "error", msg: error.message });
      } else {
        setBanner({ type: "ok", msg: t(`${BASE}.banner.created`) });
        setFormOpen(false);
        await loadContractTypes();
      }
    } else if (editingId) {
      const { error } = await supabase
        .from("hr_core_contract_types")
        .update(formData)
        .eq("id", editingId);
      if (error) {
        setBanner({ type: "error", msg: error.message });
      } else {
        setBanner({ type: "ok", msg: t(`${BASE}.banner.updated`) });
        setFormOpen(false);
        await loadContractTypes();
      }
    }
    setSaving(false);
    setTimeout(() => setBanner(null), 4000);
  }

  async function toggleActive(ct: HrContractType) {
    const supabase = supabaseRef.current;
    if (!supabase) return;
    const { error } = await supabase
      .from("hr_core_contract_types")
      .update({ is_active: !ct.is_active })
      .eq("id", ct.id);
    if (error) {
      setBanner({ type: "error", msg: error.message });
    } else {
      setContractTypes(
        contractTypes.map((c) => (c.id === ct.id ? { ...c, is_active: !c.is_active } : c)),
      );
    }
    setTimeout(() => setBanner(null), 4000);
  }

  const editingName = editingId
    ? contractTypes.find((c) => c.id === editingId)?.name
    : undefined;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {banner ? (
        <div
          className={`shrink-0 rounded-[5px] border px-4 py-3 text-sm ${
            banner.type === "ok"
              ? "ui-status ui-status--ok"
              : "ui-status ui-status--bad"
          }`}
        >
          {banner.type === "ok" ? "✓ " : "✗ "}
          {banner.msg}
        </div>
      ) : null}

      {contractTypes.length === 0 && !loading ? (
        <div className="shrink-0">
          <Button variant="default" size="sm" onClick={initializeDefaults} disabled={initializing}>
            {initializing ? t(`${BASE}.loadDefaultsInitializing`) : t(`${BASE}.loadDefaults`)}
          </Button>
        </div>
      ) : null}

      <ListBrowsePageFrame>
        <ListBrowsePageHeader
          title={t(`${BASE}.title`)}
          description={t(`${BASE}.subtitle`)}
          searchId="hr-contract-types-search"
          searchValue={query}
          onSearchChange={() => {}}
          searchPlaceholder={`${t(`${BASE}.table.code`)}, ${t("common.name")}…`}
          grow={false}
          filtersActive={browseFiltersActive}
          onResetFilters={resetBrowseFilters}
          trailing={
            <BrowseHeaderPrimaryButton
              onClick={openCreate}
              label={t(`${BASE}.actions.newType`)}
              shortLabel={t("common.createShort")}
            />
          }
        />

        <HrContractTypesFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          mode={formMode}
          formData={formData}
          onFormDataChange={setFormData}
          onSave={saveContractType}
          saving={saving}
          editName={editingName}
        />

        {loading ? (
          <TableSkeleton rows={6} columns={5} className="ui-section p-5" />
        ) : (
          <ListBrowseTableSlot>
            <HrContractTypesBrowseTable
              contractTypes={filtered}
              emptyMessage={t(`${BASE}.empty.noTypes`)}
              categoryFilter={categoryFilter}
              categoryFilterOptions={categoryFilterOptions}
              onCategoryFilterChange={setCategoryFilter}
              onEdit={openEdit}
              onToggleActive={toggleActive}
            />
          </ListBrowseTableSlot>
        )}

        {!loading ? (
          <div className={LIST_TABLE_COUNT_FOOTER_CLASS}>
            {filtered.length} / {contractTypes.length}
          </div>
        ) : null}
      </ListBrowsePageFrame>

      <div className="shrink-0 rounded-[5px] border ui-surface-brand-tint p-4 text-sm text-company-primary">
        <strong>{t(`${BASE}.note.label`)}</strong> {t(`${BASE}.note.text`)}
      </div>
    </div>
  );
}
