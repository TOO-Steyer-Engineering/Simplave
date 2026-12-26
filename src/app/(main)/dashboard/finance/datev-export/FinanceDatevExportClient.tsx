"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download } from "lucide-react";
import { BrowseHeaderPrimaryButton } from "@/components/ui/browse-header-primary-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { useT } from "@/i18n/useT";
import { DATEV_DOCUMENT_KINDS } from "@/lib/finance/datev/types";
import { Routes } from "@/lib/routes";
import { startFinanceDatevExport } from "./actions";
import { cn } from "@/lib/utils";

const S = "finance.datevExport";

export type DatevExportRunRow = {
  id: string;
  status: string;
  date_from: string;
  date_to: string;
  lines_total: number;
  errors_count: number;
  created_at: string;
  finance_datev_targets: { name: string; skr: string } | null;
};

type Target = { id: string; name: string; skr: string };

type Props = {
  targets: Target[];
  runs: DatevExportRunRow[];
  canWrite: boolean;
};

export function FinanceDatevExportClient({ targets, runs, canWrite }: Props) {
  const t = useT();
  const router = useRouter();
  const [banner, setBanner] = useState<{ type: "ok" | "error"; msg: string } | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(formData: FormData) {
    setPending(true);
    const res = await startFinanceDatevExport(formData);
    setPending(false);
    if (!res.ok) {
      setBanner({ type: "error", msg: res.error });
      return;
    }
    setBanner({ type: "ok", msg: t(`${S}.started`) });
    router.refresh();
  }

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader title={t(`${S}.title`)} showSearch={false} searchValue="" onSearchChange={() => {}} />
      <p className="text-sm text-muted-foreground">{t(`${S}.subtitle`)}</p>

      {banner ? (
        <div
          className={cn(
            "rounded-[5px] border px-4 py-3 text-sm",
            banner.type === "ok"
              ? "ui-status ui-status--ok"
              : "ui-status ui-status--bad",
          )}
        >
          {banner.msg}
        </div>
      ) : null}

      {targets.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t(`${S}.noTargets`)}{" "}
          <Link href={Routes.settings.modules.finance.datev} className="underline">
            {t(`${S}.setupDatev`)}
          </Link>
        </p>
      ) : canWrite ? (
        <form action={onSubmit} className="ui-section grid gap-4 p-4 sm:grid-cols-2">
          <label className="text-sm">
            <div className="mb-1 text-xs text-muted-foreground">{t(`${S}.target`)}</div>
            <NativeSelect name="target_id" required className="w-full">
              {targets.map((dt) => (
                <option key={dt.id} value={dt.id}>
                  {dt.name} ({dt.skr})
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="text-sm">
            <div className="mb-1 text-xs text-muted-foreground">{t(`${S}.dateFrom`)}</div>
            <Input name="date_from" type="date" required />
          </label>
          <label className="text-sm">
            <div className="mb-1 text-xs text-muted-foreground">{t(`${S}.dateTo`)}</div>
            <Input name="date_to" type="date" required />
          </label>
          <fieldset className="sm:col-span-2 space-y-2">
            <legend className="text-xs text-muted-foreground">{t(`${S}.kinds`)}</legend>
            {DATEV_DOCUMENT_KINDS.map((kind) => (
              <label key={kind} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name={`kind_${kind}`} defaultChecked />
                {t(`${S}.kind.${kind}`)}
              </label>
            ))}
          </fieldset>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" name="include_exported" />
            {t(`${S}.includeExported`)}
          </label>
          <div>
            <BrowseHeaderPrimaryButton
              type="submit"
              disabled={pending}
              label={t(`${S}.start`)}
              shortLabel={t(`${S}.start`)}
              icon={<Download aria-hidden className="shrink-0" />}
            />
          </div>
        </form>
      ) : null}

      <section className="ui-section space-y-3 p-4">
        <h2 className="text-sm font-semibold">{t(`${S}.runs`)}</h2>
        {runs.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t(`${S}.emptyRuns`)}</p>
        ) : (
          <ul className="space-y-2">
            {runs.map((run) => (
              <li
                key={run.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-[var(--shell-border-subtle)] px-3 py-2 text-sm"
              >
                <div>
                  <div className="font-medium">
                    {run.date_from} – {run.date_to} · {run.finance_datev_targets?.name ?? "—"}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {run.status} · {run.lines_total} {t(`${S}.lines`)} · {run.errors_count} {t(`${S}.errors`)}
                  </div>
                </div>
                <div className="flex gap-2">
                  {run.status === "GENERATED" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      nativeButton={false}
                      render={
                        <a href={`${Routes.finance.datevExport}/${run.id}/download?type=DATEV_EXTF`} />
                      }
                    >
                      {t(`${S}.downloadExtf`)}
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="outline"
                    nativeButton={false}
                    render={
                      <a href={`${Routes.finance.datevExport}/${run.id}/download?type=CONTROL_REPORT`} />
                    }
                  >
                    {t(`${S}.downloadControl`)}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </ListBrowsePageFrame>
  );
}
