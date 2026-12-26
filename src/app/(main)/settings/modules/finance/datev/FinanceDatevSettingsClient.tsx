"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BrowseHeaderPrimaryButton } from "@/components/ui/browse-header-primary-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { DatevConnectionCard } from "@/app/(main)/settings/modules/hr/datev/DatevConnectionCard";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { formDialogContentClass, formDialogFieldStackClass, formDialogFooterClass, formDialogFormClass } from "@/lib/ui/dialog-form-patterns";
import { useT } from "@/i18n/useT";
import { createFinanceDatevTarget, saveFinanceDatevMaps } from "./actions";
import type { DatevAccountMapRow, DatevBuMapRow } from "@/lib/finance/datev/mapping-from-rows";
import { cn } from "@/lib/utils";

const S = "settings.finance.datev";

export type FinanceDatevTarget = {
  id: string;
  name: string;
  skr: "SKR03" | "SKR04";
  advisor_no: string;
  client_no: string;
  fiscal_year_start: string;
  account_length: 4 | 8;
};

type Props = {
  initialTargets: FinanceDatevTarget[];
  initialAccountRows: Record<string, DatevAccountMapRow[]>;
  initialBuRows: Record<string, DatevBuMapRow[]>;
  canConfigure: boolean;
};

export function FinanceDatevSettingsClient({
  initialTargets,
  initialAccountRows,
  initialBuRows,
  canConfigure,
}: Props) {
  const t = useT();
  const router = useRouter();
  const targets = initialTargets;
  const [selectedId, setSelectedId] = useState(initialTargets[0]?.id ?? "");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [banner, setBanner] = useState<{ type: "ok" | "error"; msg: string } | null>(null);
  const [accountRows, setAccountRows] = useState(initialAccountRows);
  const [buRows, setBuRows] = useState(initialBuRows);

  useEffect(() => {
    setAccountRows(initialAccountRows);
    setBuRows(initialBuRows);
  }, [initialAccountRows, initialBuRows]);

  useEffect(() => {
    if (initialTargets.length === 0) {
      setSelectedId("");
      return;
    }
    if (!initialTargets.some((row) => row.id === selectedId)) {
      setSelectedId(initialTargets[0].id);
    }
  }, [initialTargets, selectedId]);

  const selectedAccounts = useMemo(() => accountRows[selectedId] ?? [], [accountRows, selectedId]);
  const selectedBu = useMemo(() => buRows[selectedId] ?? [], [buRows, selectedId]);

  function flash(type: "ok" | "error", msg: string) {
    setBanner({ type, msg });
    setTimeout(() => setBanner(null), 4000);
  }

  async function onCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = await createFinanceDatevTarget({
      name: String(fd.get("name") ?? ""),
      skr: fd.get("skr") === "SKR04" ? "SKR04" : "SKR03",
      advisorNo: String(fd.get("advisor_no") ?? ""),
      clientNo: String(fd.get("client_no") ?? ""),
      fiscalYearStart: String(fd.get("fiscal_year_start") ?? ""),
      accountLength: fd.get("account_length") === "8" ? 8 : 4,
    });
    if (!res.ok) {
      flash("error", res.error);
      return;
    }
    setDialogOpen(false);
    flash("ok", t(`${S}.saved`));
    router.refresh();
  }

  async function onSaveMaps(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedId) return;
    const fd = new FormData(e.currentTarget);
    const nextAccounts = selectedAccounts.map((row, i) => ({
      ...row,
      account: String(fd.get(`account-${i}`) ?? row.account),
    }));
    const nextBu = selectedBu.map((row, i) => ({
      ...row,
      bu_key: String(fd.get(`bu-${i}`) ?? row.bu_key),
    }));
    const res = await saveFinanceDatevMaps({
      targetId: selectedId,
      accountRows: nextAccounts,
      buRows: nextBu,
    });
    if (!res.ok) {
      flash("error", res.error);
      return;
    }
    setAccountRows((prev) => ({ ...prev, [selectedId]: nextAccounts }));
    setBuRows((prev) => ({ ...prev, [selectedId]: nextBu }));
    flash("ok", t(`${S}.mapsSaved`));
  }

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t(`${S}.title`)}
        showSearch={false}
        searchValue=""
        onSearchChange={() => {}}
        trailing={
          canConfigure ? (
            <BrowseHeaderPrimaryButton
              onClick={() => setDialogOpen(true)}
              label={t(`${S}.addConnection`)}
              shortLabel={t("common.newShort")}
            />
          ) : null
        }
      />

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

      <p className="text-sm text-muted-foreground">{t(`${S}.subtitle`)}</p>

      {targets.length === 0 ? (
        <p className="rounded-[5px] border border-dashed border-[var(--shell-border-subtle)] px-4 py-8 text-center text-sm text-muted-foreground">
          {t(`${S}.emptyConnections`)}
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {targets.map((dt) => (
            <DatevConnectionCard
              key={dt.id}
              name={dt.name}
              program={dt.skr}
              advisorNo={dt.advisor_no}
              clientNo={dt.client_no}
              advisorLabel={t(`${S}.advisorNumber`)}
              clientLabel={t(`${S}.clientNumber`)}
              selected={selectedId === dt.id}
              onSelect={() => setSelectedId(dt.id)}
            />
          ))}
        </div>
      )}

      {selectedId && canConfigure ? (
        <form onSubmit={onSaveMaps} className="ui-section space-y-4 p-4">
          <h2 className="text-sm font-semibold">{t(`${S}.accountsTitle`)}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {selectedAccounts.map((row, i) => (
              <label key={`${row.kind}-${row.tax_rate_bps ?? "x"}`} className="text-sm">
                <div className="mb-1 text-xs text-muted-foreground">
                  {t(`${S}.accountKind.${row.kind}`)}
                  {row.tax_rate_bps != null ? ` ${row.tax_rate_bps / 100}%` : ""}
                </div>
                <Input name={`account-${i}`} defaultValue={row.account} required />
              </label>
            ))}
          </div>
          <h2 className="text-sm font-semibold">{t(`${S}.buTitle`)}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {selectedBu.map((row, i) => (
              <label key={`${row.direction}-${row.tax_rate_bps}`} className="text-sm">
                <div className="mb-1 text-xs text-muted-foreground">
                  {t(`${S}.buDirection.${row.direction}`)} {row.tax_rate_bps / 100}%
                </div>
                <Input name={`bu-${i}`} defaultValue={row.bu_key} />
              </label>
            ))}
          </div>
          <Button type="submit">{t("common.save")}</Button>
        </form>
      ) : null}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className={formDialogContentClass}>
          <form onSubmit={onCreate} className={formDialogFormClass}>
            <DialogHeader>
              <DialogTitle>{t(`${S}.dialogTitle`)}</DialogTitle>
            </DialogHeader>
            <ModalDialogBody className={formDialogFieldStackClass}>
              <div className="space-y-1">
                <Label htmlFor="datev-name">{t(`${S}.name`)}</Label>
                <Input id="datev-name" name="name" required />
              </div>
              <div className="space-y-1">
                <Label htmlFor="datev-skr">{t(`${S}.skr`)}</Label>
                <NativeSelect id="datev-skr" name="skr" className="w-full">
                  <option value="SKR03">SKR 03</option>
                  <option value="SKR04">SKR 04</option>
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label htmlFor="datev-advisor">{t(`${S}.advisorNumber`)}</Label>
                <Input id="datev-advisor" name="advisor_no" required />
              </div>
              <div className="space-y-1">
                <Label htmlFor="datev-client">{t(`${S}.clientNumber`)}</Label>
                <Input id="datev-client" name="client_no" required />
              </div>
              <div className="space-y-1">
                <Label htmlFor="datev-wj">{t(`${S}.fiscalYearStart`)}</Label>
                <Input id="datev-wj" name="fiscal_year_start" type="date" required />
              </div>
              <div className="space-y-1">
                <Label htmlFor="datev-len">{t(`${S}.accountLength`)}</Label>
                <NativeSelect id="datev-len" name="account_length" className="w-full">
                  <option value="4">4</option>
                  <option value="8">8</option>
                </NativeSelect>
              </div>
            </ModalDialogBody>
            <DialogFooter className={formDialogFooterClass}>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit">{t("common.save")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </ListBrowsePageFrame>
  );
}
