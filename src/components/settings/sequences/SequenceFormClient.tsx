"use client";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useT } from "@/i18n/useT";
import type { SequenceSettingsModule } from "@/lib/sequences/constants";
import { getDefaultSequencePreset } from "@/lib/sequences/default-presets";
import { buildSequencePreview } from "@/lib/sequences/preview";
import { SequenceFormatPlaceholderHints } from "./SequenceFormatPlaceholderHints";
import { createModuleSequence, updateModuleSequence } from "@/app/(main)/settings/modules/sequences/sequence-form-actions";
import { Routes } from "@/lib/routes";
import type {
  SequenceFormInitial,
  SiteOption,
} from "@/lib/sequences/sequence-form-types";

export type { SequenceFormInitial, SiteOption };

type Props = {
  module: SequenceSettingsModule;
  mode: "create" | "edit";
  /** Set from route (HR=employee, projects=project, finance=document type). Not shown as a form field. */
  fixedSequenceType: string;
  /** Employee sequences: reset policy is always "never" and hidden. */
  hideResetPolicy: boolean;
  initial?: SequenceFormInitial | null;
  sites: SiteOption[];
  scopeMode: string | null;
  /** From ?error= on the URL (server passes decoded message or known key). */
  urlError?: string | null;
};

function listPath(mod: SequenceSettingsModule): string {
  switch (mod) {
    case "finance":
      return Routes.settings.modules.finance.sequences;
    case "hr":
      return Routes.settings.modules.hr.sequences;
    case "projects":
      return Routes.settings.modules.projects.sequences;
    default:
      return "/settings";
  }
}

export function SequenceFormClient({
  module,
  mode,
  fixedSequenceType,
  hideResetPolicy,
  initial,
  sites,
  scopeMode,
  urlError,
}: Props) {
  const t = useT();

  const preset = mode === "create" && !initial ? getDefaultSequencePreset(fixedSequenceType) : null;

  const [prefix, setPrefix] = useState(initial?.format_prefix ?? preset?.format_prefix ?? "");
  const [infix, setInfix] = useState(initial?.format_infix ?? preset?.format_infix ?? "");
  const [padding, setPadding] = useState(String(initial?.padding ?? preset?.padding ?? 5));
  const [nextValue, setNextValue] = useState(String(initial?.next_value ?? 1));
  const [resetPolicy, setResetPolicy] = useState(
    hideResetPolicy
      ? "never"
      : initial?.reset_policy === "yearly"
        ? "yearly"
        : preset?.reset_policy === "yearly"
          ? "yearly"
          : "never"
  );
  const [year, setYear] = useState(String(initial?.year ?? new Date().getFullYear()));

  const effectiveReset = hideResetPolicy ? "never" : resetPolicy;

  const preview = useMemo(() => {
    const pad = Math.min(20, Math.max(1, parseInt(padding, 10) || 5));
    const nv = Math.max(1, parseInt(nextValue, 10) || 1);
    const y =
      effectiveReset === "yearly" ? parseInt(year, 10) || new Date().getFullYear() : null;
    return buildSequencePreview(
      {
        format_prefix: prefix,
        format_infix: infix,
        padding: pad,
        next_value: nv,
        year: y,
      },
      new Date().getFullYear()
    );
  }, [prefix, infix, padding, nextValue, effectiveReset, year]);

  const showSite = scopeMode === "per_site" && sites.length > 0;

  const resolvedUrlError =
    urlError === "name_required"
      ? t("financeSequences.errorNameRequired")
      : urlError === "no_tenant"
        ? t("errors.codes.TENANT_NOT_SET")
        : urlError && !["forbidden", "invalid_type"].includes(urlError)
          ? decodeURIComponent(urlError)
          : urlError === "forbidden"
            ? t("financeSequences.errorForbidden")
            : null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {resolvedUrlError ? (
        <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]">
          {resolvedUrlError}
        </div>
      ) : null}
      <div className="flex items-center justify-between gap-4">
        <Link
          href={listPath(module)}
          className="text-sm font-medium text-[var(--theme-link)] hover:underline"
        >
          {t("common.back")}
        </Link>
      </div>

      <form
        action={mode === "create" ? createModuleSequence : updateModuleSequence}
        className="space-y-4 rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-6"
      >
        <input type="hidden" name="module" value={module} />
        <input type="hidden" name="type" value={mode === "edit" ? (initial?.type ?? fixedSequenceType) : fixedSequenceType} />
        {mode === "edit" && initial ? <input type="hidden" name="id" value={initial.id} /> : null}

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">{t("financeSequences.label")} *</span>
          <Input
            name="name"
            required
            defaultValue={initial?.name ?? preset?.name ?? ""}
            placeholder={preset?.name ?? ""} className="w-full"
           />
          <span className="text-xs text-muted-foreground">{t("financeSequences.labelHint")}</span>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">{t("financeSequences.description")}</span>
          <Textarea
            name="description"
            rows={2}
            defaultValue={initial?.description ?? preset?.description ?? ""}
            placeholder={preset?.description ?? ""}
            className="w-full"
          />
          <span className="text-xs text-muted-foreground">{t("financeSequences.descriptionHint")}</span>
        </label>

        {showSite ? (
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">{t("financeSequences.siteOptional")}</span>
            <NativeSelect
              name="site_id"
              defaultValue={initial?.site_id ?? ""}
            >
              <option value="">{t("financeSequences.tenantWide")}</option>
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </NativeSelect>
          </label>
        ) : mode === "edit" && initial?.site_id ? (
          <input type="hidden" name="site_id" value={initial.site_id} />
        ) : null}

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">{t("financeSequences.prefix")}</span>
          <Input
            name="format_prefix"
            value={prefix}
            onChange={(e) => setPrefix(e.target.value)}
            className="font-mono text-xs"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">{t("financeSequences.separator")}</span>
          <div className="flex items-center gap-1.5">
            <Input
              name="format_infix"
              value={infix}
              onChange={(e) => setInfix(e.target.value)}
              placeholder="{YYYY}-{MM}-"
              className="min-w-0 flex-1 font-mono text-xs"
            />
            <SequenceFormatPlaceholderHints />
          </div>
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">{t("financeSequences.padding")}</span>
            <Input
              name="padding"
              type="number"
              min={1}
              max={20}
              value={padding}
              onChange={(e) => setPadding(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">{t("financeSequences.nextValue")}</span>
            <Input
              name="next_value"
              type="number"
              min={1}
              value={nextValue}
              onChange={(e) => setNextValue(e.target.value)}
            />
          </label>
        </div>

        {hideResetPolicy ? (
          <>
            <input type="hidden" name="reset_policy" value="never" />
            <input type="hidden" name="year" value="" />
          </>
        ) : (
          <>
            <fieldset className="space-y-2 text-sm">
              <legend className="font-medium">{t("financeSequences.resetPolicy")}</legend>
              <p className="text-xs text-[var(--shell-text-secondary)]">{t("financeSequences.resetPolicyHelp")}</p>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="reset_policy"
                  value="never"
                  checked={resetPolicy === "never"}
                  onChange={() => setResetPolicy("never")}
                />
                {t("financeSequences.resetNever")}
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="reset_policy"
                  value="yearly"
                  checked={resetPolicy === "yearly"}
                  onChange={() => setResetPolicy("yearly")}
                />
                {t("financeSequences.resetYearly")}
              </label>
            </fieldset>

            {resetPolicy === "yearly" ? (
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">{t("financeSequences.year")}</span>
                <Input
                  name="year"
                  type="number"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                />
              </label>
            ) : (
              <input type="hidden" name="year" value="" />
            )}
          </>
        )}

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="is_active" value="1" defaultChecked={initial?.is_active !== false}  className="size-4 rounded-[5px] border border-input" />
          {t("common.active")}
        </label>

        <div className="rounded-[5px] border border-dashed border-input bg-[var(--color-neutral-100)] px-3 py-2 text-sm">
          <div className="font-medium text-[var(--shell-text-secondary)]">{t("financeSequences.preview")}</div>
          <code className="mt-1 block font-mono text-xs text-[var(--shell-text-primary)]">{preview}</code>
        </div>

        <div className="flex gap-3 pt-2">
          <Button type="submit" variant="default" size="sm">
            {mode === "create" ? t("common.create") : t("common.save")}
          </Button>
          <Button variant="outline" size="sm" nativeButton={false} render={<Link href={listPath(module)} />}>
            {t("common.cancel")}
          </Button>
        </div>
      </form>
    </div>
  );
}
