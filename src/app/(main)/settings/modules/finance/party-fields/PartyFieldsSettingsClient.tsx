"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CountryCombobox } from "@/components/system/CountryCombobox";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useT } from "@/i18n/useT";
import {
  getSystemTaxIdProfile,
  type PartyTaxIdSlotIndex,
} from "@/lib/finance/party-tax-id-catalog";
import type { PartyTaxIdSlotOverride } from "@/lib/finance/party-tax-id-profile";
import {
  createPartyCustomFieldDef,
  listTaxIdOverrides,
  resetTaxIdOverridesForCountry,
  setPartyCustomFieldActive,
  updatePartyCustomFieldDef,
  upsertTaxIdOverride,
  type PartyCustomFieldDef,
  type PartyCustomFieldModule,
  type PartyCustomFieldType,
} from "./actions";

type SlotDraft = {
  slot: PartyTaxIdSlotIndex;
  labelI18nKey: string;
  semanticKey: string;
  labelOverride: string;
  required: boolean;
  enabled: boolean;
};

const FIELD_TYPES: PartyCustomFieldType[] = ["text", "number", "date", "boolean", "select"];

function draftsFromProfile(
  countryCode: string,
  overrides: PartyTaxIdSlotOverride[],
): SlotDraft[] {
  const profile = getSystemTaxIdProfile(countryCode);
  const bySlot = new Map(overrides.map((o) => [o.slot, o]));
  return profile.slots.map((def) => {
    const override = bySlot.get(def.slot);
    return {
      slot: def.slot,
      labelI18nKey: def.labelI18nKey,
      semanticKey: def.semanticKey,
      labelOverride: override?.labelOverride?.trim() ?? "",
      required: override?.requiredOverride ?? Boolean(def.required),
      enabled: override?.enabled !== false,
    };
  });
}

type CreateDraft = {
  module: PartyCustomFieldModule;
  field_key: string;
  label: string;
  field_type: PartyCustomFieldType;
  is_required: boolean;
  is_active: boolean;
};

type EditDraft = {
  id: string;
  label: string;
  field_type: PartyCustomFieldType;
  is_required: boolean;
};

type Props = {
  initialCountryCode: string;
  initialOverrides: PartyTaxIdSlotOverride[];
  initialCustomFields: PartyCustomFieldDef[];
};

export function PartyFieldsSettingsClient({
  initialCountryCode,
  initialOverrides,
  initialCustomFields,
}: Props) {
  const t = useT();
  const router = useRouter();
  const [tab, setTab] = useState("customFields");
  const [countryCode, setCountryCode] = useState(initialCountryCode);
  const [drafts, setDrafts] = useState(() =>
    draftsFromProfile(initialCountryCode, initialOverrides),
  );
  const [fields, setFields] = useState(initialCustomFields);
  const [moduleFilter, setModuleFilter] = useState<"" | PartyCustomFieldModule>("");
  const [createDraft, setCreateDraft] = useState<CreateDraft>({
    module: "customers",
    field_key: "",
    label: "",
    field_type: "text",
    is_required: false,
    is_active: true,
  });
  const [editDraft, setEditDraft] = useState<EditDraft | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [customMsg, setCustomMsg] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setFields(initialCustomFields);
  }, [initialCustomFields]);

  useEffect(() => {
    let cancelled = false;
    startTransition(async () => {
      const res = await listTaxIdOverrides(countryCode);
      if (cancelled) return;
      if (!res.ok) {
        setMsg(res.error);
        setDrafts(draftsFromProfile(countryCode, []));
        return;
      }
      setMsg(null);
      setDrafts(draftsFromProfile(countryCode, res.overrides));
    });
    return () => {
      cancelled = true;
    };
  }, [countryCode]);

  function updateDraft(slot: PartyTaxIdSlotIndex, patch: Partial<SlotDraft>) {
    setDrafts((prev) =>
      prev.map((row) => (row.slot === slot ? { ...row, ...patch } : row)),
    );
  }

  function onSave() {
    startTransition(async () => {
      setMsg(null);
      for (const row of drafts) {
        const res = await upsertTaxIdOverride({
          countryCode,
          slot: row.slot,
          labelOverride: row.labelOverride,
          requiredOverride: row.required,
          enabled: row.enabled,
        });
        if (!res.ok) {
          setMsg(res.error);
          return;
        }
      }
      setMsg(t("financePartyFields.taxIds.saved"));
      router.refresh();
    });
  }

  function onReset() {
    startTransition(async () => {
      setMsg(null);
      const res = await resetTaxIdOverridesForCountry(countryCode);
      if (!res.ok) {
        setMsg(res.error);
        return;
      }
      setDrafts(draftsFromProfile(countryCode, []));
      setMsg(t("financePartyFields.taxIds.resetDone"));
      router.refresh();
    });
  }

  function moduleLabel(module: PartyCustomFieldModule) {
    return module === "customers"
      ? t("financePartyFields.customFields.moduleCustomers")
      : t("financePartyFields.customFields.moduleVendors");
  }

  function typeLabel(fieldType: PartyCustomFieldType) {
    return t(`financeCustomFields.types.${fieldType}`);
  }

  function onCreateField() {
    startTransition(async () => {
      setCustomMsg(null);
      const res = await createPartyCustomFieldDef(createDraft);
      if (!res.ok) {
        setCustomMsg(res.error);
        return;
      }
      setFields((prev) =>
        [...prev, res.field].sort((a, b) =>
          a.module === b.module
            ? a.label.localeCompare(b.label)
            : a.module.localeCompare(b.module),
        ),
      );
      setCreateDraft({
        module: createDraft.module,
        field_key: "",
        label: "",
        field_type: "text",
        is_required: false,
        is_active: true,
      });
      setCustomMsg(t("financePartyFields.customFields.created"));
      router.refresh();
    });
  }

  function onSaveEdit() {
    if (!editDraft) return;
    startTransition(async () => {
      setCustomMsg(null);
      const res = await updatePartyCustomFieldDef(editDraft);
      if (!res.ok) {
        setCustomMsg(res.error);
        return;
      }
      setFields((prev) => prev.map((row) => (row.id === res.field.id ? res.field : row)));
      setEditDraft(null);
      setCustomMsg(t("financePartyFields.customFields.updated"));
      router.refresh();
    });
  }

  function onToggleActive(field: PartyCustomFieldDef) {
    startTransition(async () => {
      setCustomMsg(null);
      const res = await setPartyCustomFieldActive({
        id: field.id,
        is_active: !field.is_active,
      });
      if (!res.ok) {
        setCustomMsg(res.error);
        return;
      }
      setFields((prev) => prev.map((row) => (row.id === res.field.id ? res.field : row)));
      router.refresh();
    });
  }

  const visibleFields = moduleFilter
    ? fields.filter((row) => row.module === moduleFilter)
    : fields;

  return (
    <Tabs value={tab} onValueChange={setTab} className="flex flex-col gap-4">
      <TabsList variant="line" aria-label={t("financePartyFields.title")}>
        <TabsTrigger value="customFields">
          {t("financePartyFields.tab.customFields")}
        </TabsTrigger>
        <TabsTrigger value="taxIds">{t("financePartyFields.tab.taxIds")}</TabsTrigger>
      </TabsList>

      <TabsContent value="customFields" className="flex flex-col gap-4">
        <div className="grid max-w-xs gap-2">
          <Label htmlFor="party-fields-module-filter">
            {t("financePartyFields.customFields.module")}
          </Label>
          <NativeSelect
            id="party-fields-module-filter"
            value={moduleFilter}
            onChange={(e) =>
              setModuleFilter((e.target.value || "") as "" | PartyCustomFieldModule)
            }
            disabled={pending}
          >
            <option value="">{t("common.all")}</option>
            <option value="customers">
              {t("financePartyFields.customFields.moduleCustomers")}
            </option>
            <option value="vendors">
              {t("financePartyFields.customFields.moduleVendors")}
            </option>
          </NativeSelect>
        </div>

        <div className="grid max-w-2xl gap-3 rounded-[5px] border border-border p-4">
          <div className="text-sm font-medium">{t("financePartyFields.customFields.newField")}</div>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="cf-module">{t("financePartyFields.customFields.module")}</Label>
              <NativeSelect
                id="cf-module"
                value={createDraft.module}
                onChange={(e) =>
                  setCreateDraft((prev) => ({
                    ...prev,
                    module: e.target.value as PartyCustomFieldModule,
                  }))
                }
                disabled={pending}
              >
                <option value="customers">
                  {t("financePartyFields.customFields.moduleCustomers")}
                </option>
                <option value="vendors">
                  {t("financePartyFields.customFields.moduleVendors")}
                </option>
              </NativeSelect>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="cf-type">{t("financeCustomFields.fieldType")}</Label>
              <NativeSelect
                id="cf-type"
                value={createDraft.field_type}
                onChange={(e) =>
                  setCreateDraft((prev) => ({
                    ...prev,
                    field_type: e.target.value as PartyCustomFieldType,
                  }))
                }
                disabled={pending}
              >
                {FIELD_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {typeLabel(type)}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="cf-label">{t("financeCustomFields.label")}</Label>
              <Input
                id="cf-label"
                value={createDraft.label}
                onChange={(e) =>
                  setCreateDraft((prev) => ({ ...prev, label: e.target.value }))
                }
                disabled={pending}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="cf-key">{t("financeCustomFields.fieldKey")}</Label>
              <Input
                id="cf-key"
                value={createDraft.field_key}
                onChange={(e) =>
                  setCreateDraft((prev) => ({ ...prev, field_key: e.target.value }))
                }
                placeholder={t("financePartyFields.customFields.fieldKeyHint")}
                disabled={pending}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={createDraft.is_required}
                onCheckedChange={(checked) =>
                  setCreateDraft((prev) => ({ ...prev, is_required: Boolean(checked) }))
                }
                disabled={pending}
              />
              {t("common.requiredField")}
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={createDraft.is_active}
                onCheckedChange={(checked) =>
                  setCreateDraft((prev) => ({ ...prev, is_active: Boolean(checked) }))
                }
                disabled={pending}
              />
              {t("common.active")}
            </label>
          </div>
          <div>
            <Button type="button" size="sm" onClick={onCreateField} disabled={pending}>
              {pending
                ? t("financePartyFields.customFields.saving")
                : t("financePartyFields.customFields.create")}
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-[5px] border border-border">
          <table className="min-w-full text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs font-medium text-muted-foreground">
              <tr>
                <th className="px-4 py-3">{t("financePartyFields.customFields.module")}</th>
                <th className="px-4 py-3">{t("financeCustomFields.label")}</th>
                <th className="px-4 py-3">{t("financeCustomFields.fieldKey")}</th>
                <th className="px-4 py-3">{t("financeCustomFields.fieldType")}</th>
                <th className="px-4 py-3">{t("common.requiredField")}</th>
                <th className="px-4 py-3">{t("common.active")}</th>
                <th className="px-4 py-3">{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {visibleFields.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    {t("financePartyFields.customFields.empty")}
                  </td>
                </tr>
              ) : (
                visibleFields.map((field) => {
                  const editing = editDraft?.id === field.id;
                  return (
                    <tr key={field.id}>
                      <td className="px-4 py-3">
                        <span className="inline-block rounded bg-muted px-2 py-0.5 text-xs font-medium">
                          {moduleLabel(field.module)}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium">
                        {editing ? (
                          <Input
                            value={editDraft.label}
                            onChange={(e) =>
                              setEditDraft((prev) =>
                                prev ? { ...prev, label: e.target.value } : prev,
                              )
                            }
                            disabled={pending}
                          />
                        ) : (
                          field.label
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                        {field.field_key}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {editing ? (
                          <NativeSelect
                            value={editDraft.field_type}
                            onChange={(e) =>
                              setEditDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      field_type: e.target.value as PartyCustomFieldType,
                                    }
                                  : prev,
                              )
                            }
                            disabled={pending}
                          >
                            {FIELD_TYPES.map((type) => (
                              <option key={type} value={type}>
                                {typeLabel(type)}
                              </option>
                            ))}
                          </NativeSelect>
                        ) : (
                          typeLabel(field.field_type)
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {editing ? (
                          <Checkbox
                            checked={editDraft.is_required}
                            onCheckedChange={(checked) =>
                              setEditDraft((prev) =>
                                prev ? { ...prev, is_required: Boolean(checked) } : prev,
                              )
                            }
                            disabled={pending}
                          />
                        ) : field.is_required ? (
                          t("common.yes")
                        ) : (
                          t("common.no")
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {field.is_active ? t("common.yes") : t("common.no")}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          {editing ? (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                onClick={onSaveEdit}
                                disabled={pending}
                              >
                                {t("financePartyFields.customFields.save")}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setEditDraft(null)}
                                disabled={pending}
                              >
                                {t("common.cancel")}
                              </Button>
                            </>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setEditDraft({
                                  id: field.id,
                                  label: field.label,
                                  field_type: field.field_type,
                                  is_required: field.is_required,
                                })
                              }
                              disabled={pending}
                            >
                              {t("common.edit")}
                            </Button>
                          )}
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => onToggleActive(field)}
                            disabled={pending}
                          >
                            {field.is_active
                              ? t("financePartyFields.customFields.deactivate")
                              : t("financePartyFields.customFields.activate")}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {customMsg ? (
          <p className="text-sm text-[var(--shell-text-primary)]">{customMsg}</p>
        ) : null}
      </TabsContent>

      <TabsContent value="taxIds" className="flex flex-col gap-4">
        <div className="grid max-w-md gap-2">
          <Label htmlFor="party-fields-tax-country">{t("financeParty.taxDomicile")}</Label>
          <CountryCombobox
            id="party-fields-tax-country"
            value={countryCode}
            onChange={setCountryCode}
            ariaLabel={t("financeParty.taxDomicile")}
          />
        </div>

        {drafts.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("financePartyFields.taxIds.noSlots")}
          </p>
        ) : (
          <ul className="grid max-w-2xl gap-4">
            {drafts.map((row) => (
              <li
                key={row.slot}
                className="grid gap-3 rounded-[5px] border border-border p-4"
              >
                <div className="text-sm font-medium">
                  {t("financePartyFields.taxIds.slotHeading", {
                    slot: String(row.slot),
                    label: t(row.labelI18nKey),
                  })}
                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                    {row.semanticKey}
                  </span>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor={`slot-label-${row.slot}`}>
                    {t("financePartyFields.taxIds.labelOverride")}
                  </Label>
                  <Input
                    id={`slot-label-${row.slot}`}
                    value={row.labelOverride}
                    placeholder={t(row.labelI18nKey)}
                    onChange={(e) =>
                      updateDraft(row.slot, { labelOverride: e.target.value })
                    }
                    disabled={pending}
                  />
                </div>
                <div className="flex flex-wrap gap-4">
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={row.required}
                      onCheckedChange={(checked) =>
                        updateDraft(row.slot, { required: Boolean(checked) })
                      }
                      disabled={pending}
                    />
                    {t("financePartyFields.taxIds.required")}
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={row.enabled}
                      onCheckedChange={(checked) =>
                        updateDraft(row.slot, { enabled: Boolean(checked) })
                      }
                      disabled={pending}
                    />
                    {t("financePartyFields.taxIds.enabled")}
                  </label>
                </div>
              </li>
            ))}
          </ul>
        )}

        {msg ? <p className="text-sm text-[var(--shell-text-primary)]">{msg}</p> : null}

        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" onClick={onSave} disabled={pending || !countryCode}>
            {pending ? t("financePartyFields.taxIds.saving") : t("financePartyFields.taxIds.save")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onReset}
            disabled={pending || !countryCode}
          >
            {t("financePartyFields.taxIds.reset")}
          </Button>
        </div>
      </TabsContent>
    </Tabs>
  );
}
