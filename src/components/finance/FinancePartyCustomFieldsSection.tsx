"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useT } from "@/i18n/useT";
import {
  MAX_PARTY_CUSTOM_FIELDS,
  emptyPartyCustomFieldDraft,
  partyCustomFieldSlug,
  type PartyCustomFieldDraft,
} from "@/lib/finance/party-custom-fields";
import { FinancePartyFormSection } from "@/components/finance/FinancePartyFormSections";

type Props = {
  idPrefix: string;
  partyKind: "customer" | "vendor";
  fields: PartyCustomFieldDraft[];
  onChange: (fields: PartyCustomFieldDraft[]) => void;
  bordered?: boolean;
  className?: string;
};

export function FinancePartyCustomFieldsSection({
  idPrefix,
  partyKind,
  fields,
  onChange,
  bordered = true,
  className,
}: Props) {
  const t = useT();
  const templatePrefix = partyKind === "customer" ? "customer" : "vendor";

  function updateRow(index: number, patch: Partial<PartyCustomFieldDraft>) {
    onChange(fields.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function removeRow(index: number) {
    onChange(fields.filter((_, i) => i !== index));
  }

  function addRow() {
    if (fields.length >= MAX_PARTY_CUSTOM_FIELDS) return;
    onChange([...fields, emptyPartyCustomFieldDraft()]);
  }

  return (
    <FinancePartyFormSection
      title={t("financeParty.customFields.title")}
      bordered={bordered}
      className={className}
    >
      <p className="text-xs text-muted-foreground">{t("financeParty.customFields.hint")}</p>
      {fields.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("financeParty.customFields.none")}</p>
      ) : (
        <ul className="space-y-3">
          {fields.map((row, index) => {
            const slug = row.label.trim() ? partyCustomFieldSlug(row.label) : null;
            return (
              <li
                key={row.id}
                className="grid gap-2 rounded-[5px] border border-border p-3 sm:grid-cols-[1fr_1fr_auto]"
              >
                <div className="space-y-1.5">
                  <Label htmlFor={`${idPrefix}-cf-label-${index}`}>
                    {t("financeParty.customFields.labelColumn")}
                  </Label>
                  <Input
                    id={`${idPrefix}-cf-label-${index}`}
                    value={row.label}
                    onChange={(e) => updateRow(index, { label: e.target.value })}
                    placeholder={t("financeParty.customFields.labelPlaceholder")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`${idPrefix}-cf-value-${index}`}>
                    {t("financeParty.customFields.valueColumn")}
                  </Label>
                  <Input
                    id={`${idPrefix}-cf-value-${index}`}
                    value={row.value}
                    onChange={(e) => updateRow(index, { value: e.target.value })}
                    placeholder={t("financeParty.customFields.valuePlaceholder")}
                  />
                </div>
                <div className="flex items-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => removeRow(index)}
                    aria-label={t("common.delete")}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </div>
                {slug ? (
                  <p className="col-span-full font-mono text-[11px] text-muted-foreground">
                    {`{{${templatePrefix}.custom.${slug}}}`}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={addRow}
        disabled={fields.length >= MAX_PARTY_CUSTOM_FIELDS}
      >
        <Plus aria-hidden />
        {t("financeParty.customFields.add")}
      </Button>
    </FinancePartyFormSection>
  );
}
