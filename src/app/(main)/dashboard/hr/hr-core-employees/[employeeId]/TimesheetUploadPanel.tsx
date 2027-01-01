"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { MonthPicker } from "@/components/ui/month-picker";
import { NativeSelect } from "@/components/ui/native-select";
import { useI18n } from "@/i18n/I18nProvider";
import { createClient as createSupabaseClient } from "@/lib/database/browser";
import type { TimesheetScope } from "@/lib/self-service/timesheet-scope";
import { uploadSignedTimesheetPaperAction } from "@/app/(main)/dashboard/self-service/timetracking/actions";
import { browserTimeZone } from "@/lib/regional/browser-time-zone";

const TS = "selfService.timesheet";

function currentIsoMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

type Props = {
  employeeId: string;
};

export function TimesheetUploadPanel({ employeeId }: Props) {
  const { t } = useI18n();
  const router = useRouter();
  const [month, setMonth] = React.useState(currentIsoMonth);
  const [scope, setScope] = React.useState<TimesheetScope>("customer");
  const [customerId, setCustomerId] = React.useState("");
  const [customers, setCustomers] = React.useState<Array<{ id: string; name: string }>>([]);
  const [file, setFile] = React.useState<File | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [info, setInfo] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [fileInputKey, setFileInputKey] = React.useState(0);

  React.useEffect(() => {
    const supabase = createSupabaseClient();
    void (async () => {
      const { data } = await supabase.schema("finance").from("customers").select("id, name").order("name");
      setCustomers((data ?? []).map((c) => ({ id: c.id as string, name: c.name as string })));
    })();
  }, []);

  const [periodYear, periodMonth] = React.useMemo(() => {
    const [year, mon] = month.split("-").map(Number);
    return [year, mon] as const;
  }, [month]);

  async function handleSubmit() {
    setError(null);
    setInfo(null);
    if (!file) {
      setError(t(`${TS}.errors.emptyFile`));
      return;
    }
    if (scope === "customer" && !customerId) {
      setError(t(`${TS}.errors.noCustomer`));
      return;
    }

    setSubmitting(true);
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = "";
      for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
      const base64 = btoa(binary);

      const result = await uploadSignedTimesheetPaperAction({
        employeeId,
        scope,
        customerId: scope === "customer" ? customerId : null,
        periodYear,
        periodMonth,
        fileBase64: base64,
        mimeType: file.type || "application/pdf",
        filename: file.name,
        timeZone: browserTimeZone(),
      });

      if (!result.ok) {
        const map: Record<string, string> = {
          INVALID_TYPE: t(`${TS}.errors.invalidType`),
          TOO_LARGE: t(`${TS}.errors.tooLarge`),
          EMPTY: t(`${TS}.errors.emptyFile`),
          NO_LINES: t(`${TS}.errors.noLines`),
          NO_CUSTOMER: t(`${TS}.errors.noCustomer`),
          FORBIDDEN: t("api.errors.forbidden"),
        };
        setError(map[result.code] ?? t(`${TS}.errors.uploadFailed`));
        return;
      }

      if (result.warning) setInfo(t(`${TS}.mirrorWarning`));
      setFile(null);
      setFileInputKey((k) => k + 1);
      router.refresh();
    } catch {
      setError(t(`${TS}.errors.uploadFailed`));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-3 space-y-3">
      <div className="text-sm font-medium">{t(`${TS}.uploadPaperTitle`)}</div>
      <p className="text-xs text-muted-foreground">{t(`${TS}.uploadPaperHint`)}</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
        <Field>
          <FieldLabel>{t("selfService.month")}</FieldLabel>
          <MonthPicker value={month} onChange={setMonth} />
        </Field>
        <Field>
          <FieldLabel htmlFor="hr-timesheet-scope">{t(`${TS}.scopeLabel`)}</FieldLabel>
          <NativeSelect
            id="hr-timesheet-scope"
            value={scope}
            onChange={(e) => setScope(e.target.value as TimesheetScope)}
          >
            <option value="customer">{t(`${TS}.scopeCustomer`)}</option>
            <option value="month">{t(`${TS}.scopeMonth`)}</option>
          </NativeSelect>
        </Field>
        {scope === "customer" ? (
          <Field>
            <FieldLabel htmlFor="hr-timesheet-customer">{t(`${TS}.customerFilter`)}</FieldLabel>
            <NativeSelect
              id="hr-timesheet-customer"
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
            >
              <option value="">{t(`${TS}.customerAll`)}</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
        ) : null}
      </div>
      <Field>
        <FieldLabel htmlFor="hr-timesheet-file">{t(`${TS}.uploadPaper`)}</FieldLabel>
        <Input
          key={fileInputKey}
          id="hr-timesheet-file"
          type="file"
          accept="application/pdf,image/jpeg,image/png"
          disabled={submitting}
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        {file ? (
          <p className="text-xs text-muted-foreground truncate" title={file.name}>
            {file.name}
          </p>
        ) : null}
      </Field>
      {error ? (
        <p className="text-sm text-[var(--status-bad-fg)]" role="alert">
          {error}
        </p>
      ) : null}
      {info ? <p className="text-sm text-[var(--status-warn-fg)]">{info}</p> : null}
      <Button type="button" size="sm" disabled={submitting} onClick={() => void handleSubmit()}>
        {submitting ? t("common.saving") : t(`${TS}.uploadPaper`)}
      </Button>
    </div>
  );
}
