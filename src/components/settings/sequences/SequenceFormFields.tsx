"use client";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Checkbox } from "@/components/ui/checkbox";

import { useMemo } from "react";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";
import { getDefaultSequencePreset } from "@/lib/sequences/default-presets";
import { buildSequencePreview } from "@/lib/sequences/preview";
import type { SiteOption } from "@/lib/sequences/sequence-form-types";
import {
  financePartyDialogGridClass,
} from "@/components/finance/FinancePartyFormSections";
import { formDialogControlClass } from "@/lib/ui/dialog-form-patterns";
import { SequenceFormatPlaceholderHints } from "./SequenceFormatPlaceholderHints";

/** Belegarten mit Kunde: hier ist „Zähler je Kunde“ möglich. */
const CUSTOMER_SCOPE_TYPES = new Set(["offer", "order", "invoice", "credit_note", "dunning", "delivery_note", "proforma_invoice"]);

export type SequenceFormFieldsState = {
  name: string;
  description: string;
  format_prefix: string;
  format_infix: string;
  padding: string;
  next_value: string;
  reset_policy: string;
  year: string;
  is_active: boolean;
  site_id: string;
  counter_scope: string;
};

type Props = {
  sequenceType: string;
  hideResetPolicy: boolean;
  scopeMode: string | null;
  sites: SiteOption[];
  state: SequenceFormFieldsState;
  onChange: (patch: Partial<SequenceFormFieldsState>) => void;
  isCreate: boolean;
  presetType?: string | null;
  className?: string;
};

export function SequenceFormFields({
  sequenceType,
  hideResetPolicy,
  scopeMode,
  sites,
  state,
  onChange,
  isCreate,
  presetType,
  className,
}: Props) {
  const t = useT();

  const preset =
    isCreate && presetType ? getDefaultSequencePreset(presetType) : null;

  const effectiveReset = hideResetPolicy ? "never" : state.reset_policy;

  const preview = useMemo(() => {
    const pad = Math.min(20, Math.max(1, parseInt(state.padding, 10) || 5));
    const nv = Math.max(1, parseInt(state.next_value, 10) || 1);
    const y =
      effectiveReset === "yearly"
        ? parseInt(state.year, 10) || new Date().getFullYear()
        : null;
    return buildSequencePreview(
      {
        format_prefix: state.format_prefix,
        format_infix: state.format_infix,
        padding: pad,
        next_value: nv,
        year: y,
      },
      new Date().getFullYear(),
    );
  }, [state.format_prefix, state.format_infix, state.padding, state.next_value, effectiveReset, state.year]);

  const showSite = scopeMode === "per_site" && sites.length > 0;
  const typeLabel = (type: string) => {
    const label = t(`sequencesTypes.${type}`);
    return label === `sequencesTypes.${type}` ? type : label;
  };

  return (
    <div className={cn(financePartyDialogGridClass, className)}>
      {!isCreate ? (
        <div className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="font-medium">{t("common.type")}</span>
          <span className="text-sm text-muted-foreground">{typeLabel(sequenceType)}</span>
        </div>
      ) : null}

      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span className="font-medium">{t("financeSequences.label")} *</span>
        <Input
          value={state.name}
          onChange={(e) => onChange({ name: e.target.value })}
          required
          placeholder={preset?.name ?? ""}
        />
        <span className="text-xs text-muted-foreground">{t("financeSequences.labelHint")}</span>
      </label>

      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        <span className="font-medium">{t("financeSequences.description")}</span>
        <Textarea
          value={state.description}
          onChange={(e) => onChange({ description: e.target.value })}
          rows={2}
          placeholder={preset?.description ?? ""}
        />
        <span className="text-xs text-muted-foreground">{t("financeSequences.descriptionHint")}</span>
      </label>

      {showSite ? (
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="font-medium">{t("financeSequences.siteOptional")}</span>
          <NativeSelect
            value={state.site_id}
            onChange={(e) => onChange({ site_id: e.target.value })}
            className={formDialogControlClass}
          >
            <option value="">{t("financeSequences.tenantWide")}</option>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </NativeSelect>
        </label>
      ) : null}

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">{t("financeSequences.prefix")}</span>
        <Input
          value={state.format_prefix}
          onChange={(e) => onChange({ format_prefix: e.target.value })}
          className="font-mono text-xs"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">{t("financeSequences.separator")}</span>
        <div className="flex items-center gap-1.5">
          <Input
            value={state.format_infix}
            onChange={(e) => onChange({ format_infix: e.target.value })}
            placeholder="{YYYY}-"
            className="min-w-0 flex-1 font-mono text-xs"
          />
          <SequenceFormatPlaceholderHints />
        </div>
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">{t("financeSequences.padding")}</span>
        <Input
          type="number"
          min={1}
          max={20}
          value={state.padding}
          onChange={(e) => onChange({ padding: e.target.value })}
        />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">{t("financeSequences.nextValue")}</span>
        <Input
          type="number"
          min={1}
          value={state.next_value}
          onChange={(e) => onChange({ next_value: e.target.value })}
        />
      </label>

      {!hideResetPolicy ? (
        <>
          <fieldset className="space-y-2 text-sm sm:col-span-2">
            <legend className="font-medium">{t("financeSequences.resetPolicy")}</legend>
            <p className="text-xs text-muted-foreground">{t("financeSequences.resetPolicyHelp")}</p>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                checked={state.reset_policy === "never"}
                onChange={() => onChange({ reset_policy: "never" })}
              />
              {t("financeSequences.resetNever")}
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                checked={state.reset_policy === "yearly"}
                onChange={() => onChange({ reset_policy: "yearly" })}
              />
              {t("financeSequences.resetYearly")}
            </label>
          </fieldset>

          {state.reset_policy === "yearly" ? (
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">{t("financeSequences.year")}</span>
              <Input
                type="number"
                value={state.year}
                onChange={(e) => onChange({ year: e.target.value })}
              />
            </label>
          ) : null}
        </>
      ) : null}

      {CUSTOMER_SCOPE_TYPES.has(sequenceType) ? (
        <fieldset className="space-y-2 text-sm sm:col-span-2" data-sequence-counter-scope>
          <legend className="font-medium">{t("financeSequences.counterScope")}</legend>
          <p className="text-xs text-muted-foreground">{t("financeSequences.counterScopeHelp")}</p>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              checked={state.counter_scope !== "customer"}
              onChange={() => onChange({ counter_scope: "global" })}
            />
            {t("financeSequences.counterGlobal")}
          </label>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              checked={state.counter_scope === "customer"}
              onChange={() => onChange({ counter_scope: "customer" })}
            />
            {t("financeSequences.counterPerCustomer")}
          </label>
        </fieldset>
      ) : null}

      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <Checkbox
          checked={state.is_active}
          onCheckedChange={(checked) => onChange({ is_active: Boolean(checked) })}
        />
        {t("common.active")}
      </label>

      <div className="rounded-[5px] border border-dashed border-input bg-muted/30 px-3 py-2 text-sm sm:col-span-2">
        <div className="font-medium text-muted-foreground">{t("financeSequences.preview")}</div>
        <code className="mt-1 block font-mono text-xs">{preview}</code>
      </div>
    </div>
  );
}

export function emptySequenceFormFieldsState(presetType?: string): SequenceFormFieldsState {
  const preset = presetType ? getDefaultSequencePreset(presetType) : null;
  return {
    name: preset?.name ?? "",
    description: preset?.description ?? "",
    format_prefix: preset?.format_prefix ?? "",
    format_infix: preset?.format_infix ?? "",
    padding: String(preset?.padding ?? 5),
    next_value: "1",
    reset_policy: preset?.reset_policy === "yearly" ? "yearly" : "never",
    year: String(new Date().getFullYear()),
    is_active: true,
    site_id: "",
    counter_scope: "global",
  };
}

export function sequenceFormFieldsFromInitial(
  initial: {
    name: string;
    description: string | null;
    format_prefix: string | null;
    format_infix: string | null;
    padding: number;
    next_value: number;
    reset_policy: string;
    year: number | null;
    is_active: boolean;
    site_id: string | null;
    counter_scope?: string | null;
  },
): SequenceFormFieldsState {
  return {
    name: initial.name,
    description: initial.description ?? "",
    format_prefix: initial.format_prefix ?? "",
    format_infix: initial.format_infix ?? "",
    padding: String(initial.padding),
    next_value: String(initial.next_value),
    reset_policy: initial.reset_policy === "yearly" ? "yearly" : "never",
    year: String(initial.year ?? new Date().getFullYear()),
    is_active: initial.is_active,
    site_id: initial.site_id ?? "",
    counter_scope: initial.counter_scope === "customer" ? "customer" : "global",
  };
}
