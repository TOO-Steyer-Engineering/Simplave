"use client";

import { useCallback, useRef, useState, type FormEvent } from "react";
import { FileSpreadsheet, Trash2 } from "lucide-react";
import { BrowseHeaderPrimaryButton } from "@/components/ui/browse-header-primary-button";
import { Badge } from "@/components/ui/badge";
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
import {
  AppTable,
  AppTableCell,
  AppTableContextRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import { DatevConnectionCard } from "./DatevConnectionCard";
import { useT } from "@/i18n/useT";
import { createClient as createBrowserClient } from "@/lib/database/browser";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import {
  LIST_TABLE_CELL_CLASS,
  LIST_TABLE_CELL_MONO_CLASS,
  LIST_TABLE_HEAD_CLASS,
  LIST_TABLE_HEADER_STICKY_CLASS,
  LIST_TABLE_WIDTH_CLASS,
} from "@/lib/ui/list-table-patterns";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  formDialogContentClass,
  formDialogFieldStackClass,
  formDialogFooterClass,
  formDialogFormClass,
} from "@/lib/ui/dialog-form-patterns";
import { cn } from "@/lib/utils";

const PAYROLL = "dashboard.personnel.hrCore.payroll";
const S = "settings.hr.datev";
const LINE_TYPES = ["time", "allowance", "deduction", "one_off", "benefit", "absence", "memo"] as const;

export type DatevTarget = {
  id: string;
  name: string;
  program: string;
  advisor_no: string | null;
  client_no: string | null;
  is_active: boolean;
};

export type InputCode = {
  id: string;
  line_type: string;
  code: string;
  default_unit: string;
  description: string;
  sort_order: number;
};

type DatevCodeMapping = {
  id: string;
  datev_target_id: string;
  internal_line_type: string;
  internal_code: string;
  datev_wage_type: string;
  datev_field: string | null;
  unit_handling: string;
  sign: string;
  is_active: boolean;
};

type Props = {
  initialTargets: DatevTarget[];
  inputCodes: InputCode[];
  canConfigure: boolean;
};

export function DatevSettingsClient({ initialTargets, inputCodes, canConfigure }: Props) {
  const t = useT();
  const supabaseRef = useRef<ReturnType<typeof createBrowserClient> | null>(null);
  const getSb = useCallback(() => {
    const existing = supabaseRef.current;
    if (existing) return existing;
    const created = createBrowserClient();
    supabaseRef.current = created;
    return created;
  }, []);

  const [targets, setTargets] = useState(initialTargets);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedId, setSelectedId] = useState("");
  const [mappings, setMappings] = useState<DatevCodeMapping[]>([]);
  const [banner, setBanner] = useState<{ type: "ok" | "error"; msg: string } | null>(null);

  function flash(type: "ok" | "error", msg: string) {
    setBanner({ type, msg });
    setTimeout(() => setBanner(null), 4000);
  }

  async function loadMappings(targetId: string) {
    setSelectedId(targetId);
    if (!targetId) {
      setMappings([]);
      return;
    }
    const { data, error } = await getSb()
      .from("hr_core_datev_code_mappings")
      .select("*")
      .eq("datev_target_id", targetId)
      .order("internal_line_type")
      .order("internal_code");
    if (error) {
      flash("error", error.message);
      return;
    }
    setMappings((data ?? []) as DatevCodeMapping[]);
  }

  async function saveTarget(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const { data: tenantId } = await getSb().rpc("current_tenant_id");
    const payload = {
      tenant_id: tenantId,
      name: fd.get("name") as string,
      program: fd.get("program") as string,
      advisor_no: (fd.get("advisor_no") as string) || null,
      client_no: (fd.get("client_no") as string) || null,
    };
    const { data, error } = await getSb().from("hr_core_datev_targets").insert(payload).select().single();
    if (error) {
      flash("error", error.message);
      return;
    }
    setTargets((prev) => [...prev, data as DatevTarget]);
    setDialogOpen(false);
    flash("ok", t(`${S}.saved`));
  }

  async function saveMapping(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedId) return;
    const fd = new FormData(e.currentTarget);
    const { data: tenantId } = await getSb().rpc("current_tenant_id");
    const payload = {
      tenant_id: tenantId,
      datev_target_id: selectedId,
      internal_line_type: fd.get("internal_line_type") as string,
      internal_code: fd.get("internal_code") as string,
      datev_wage_type: fd.get("datev_wage_type") as string,
      datev_field: (fd.get("datev_field") as string) || null,
      unit_handling: fd.get("unit_handling") as string,
      sign: fd.get("sign") as string,
      is_active: true,
    };
    const { data, error } = await getSb().from("hr_core_datev_code_mappings").insert(payload).select().single();
    if (error) {
      flash("error", error.message);
      return;
    }
    setMappings((prev) => [...prev, data as DatevCodeMapping]);
    flash("ok", t(`${PAYROLL}.messages.mappingSaved`));
    e.currentTarget.reset();
  }

  async function deleteMapping(id: string) {
    const { error } = await getSb().from("hr_core_datev_code_mappings").delete().eq("id", id);
    if (error) {
      flash("error", error.message);
      return;
    }
    setMappings((prev) => prev.filter((m) => m.id !== id));
    flash("ok", t(`${PAYROLL}.messages.mappingDeleted`));
  }

  async function toggleMappingActive(id: string, active: boolean) {
    const { error } = await getSb().from("hr_core_datev_code_mappings").update({ is_active: active }).eq("id", id);
    if (error) {
      flash("error", error.message);
      return;
    }
    setMappings((prev) => prev.map((m) => (m.id === id ? { ...m, is_active: active } : m)));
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
              program={dt.program}
              advisorNo={dt.advisor_no}
              clientNo={dt.client_no}
              advisorLabel={t(`${S}.advisorNumber`)}
              clientLabel={t(`${S}.clientNumber`)}
              selected={selectedId === dt.id}
              onSelect={() => loadMappings(dt.id)}
            />
          ))}
        </div>
      )}

      <section className="ui-section flex min-w-0 flex-col gap-3 p-4">
        <div className="flex min-w-0 items-center gap-2">
          <FileSpreadsheet className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <h2 className="truncate text-sm font-semibold text-[var(--shell-text-primary)]">
            {t(`${PAYROLL}.codeMapping.title`)}
          </h2>
        </div>
        <p className="text-sm text-muted-foreground">{t(`${PAYROLL}.codeMapping.desc`)}</p>
        <div className="ui-alert-warning text-sm">
          <strong>{t(`${PAYROLL}.codeMapping.important`)}</strong> {t(`${PAYROLL}.codeMapping.importantText`)}
        </div>

        {targets.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t(`${S}.mappingNeedsConnection`)}</p>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <Label className="text-sm font-medium">{t(`${PAYROLL}.codeMapping.selectTarget`)}</Label>
            <NativeSelect value={selectedId} onChange={(e) => loadMappings(e.target.value)} className="max-w-full">
              <option value="">{t(`${PAYROLL}.codeMapping.pleaseChoose`)}</option>
              {targets.map((dt) => (
                <option key={dt.id} value={dt.id}>
                  {dt.name} ({dt.program})
                </option>
              ))}
            </NativeSelect>
          </div>
        )}

        {selectedId && canConfigure ? (
          <form
            onSubmit={saveMapping}
            className="space-y-3 rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-muted-bg)] p-4"
          >
            <div className="text-sm font-medium">{t(`${PAYROLL}.codeMapping.addNew`)}</div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <label className="text-sm">
                <div className="mb-1 text-xs text-muted-foreground">{t(`${PAYROLL}.table.type`)}</div>
                <NativeSelect name="internal_line_type" required className="w-full">
                  {LINE_TYPES.map((k) => (
                    <option key={k} value={k}>
                      {t(`${PAYROLL}.lineTypeLabels.${k}`)}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <label className="text-sm">
                <div className="mb-1 text-xs text-muted-foreground">{t(`${PAYROLL}.codeMapping.internalCode`)}</div>
                <NativeSelect name="internal_code" required className="w-full">
                  <option value="">{t(`${PAYROLL}.manualEntry.choose`)}</option>
                  {inputCodes.map((c) => (
                    <option key={c.id} value={c.code}>
                      {c.code} — {c.description}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <label className="text-sm">
                <div className="mb-1 text-xs text-muted-foreground">{t(`${PAYROLL}.codeMapping.datevWageType`)}</div>
                <Input name="datev_wage_type" required placeholder={t(`${PAYROLL}.codeMapping.datevWageTypePlaceholder`)} className="w-full" />
              </label>
              <label className="text-sm">
                <div className="mb-1 text-xs text-muted-foreground">{t(`${PAYROLL}.codeMapping.datevField`)}</div>
                <Input name="datev_field" placeholder={t(`${PAYROLL}.codeMapping.datevFieldPlaceholder`)} className="w-full" />
              </label>
              <label className="text-sm">
                <div className="mb-1 text-xs text-muted-foreground">{t(`${PAYROLL}.codeMapping.unit`)}</div>
                <NativeSelect name="unit_handling" className="w-full">
                  <option value="hours">{t(`${PAYROLL}.manualEntry.unitOptions.hours`)}</option>
                  <option value="days">{t(`${PAYROLL}.manualEntry.unitOptions.days`)}</option>
                  <option value="amount">{t(`${PAYROLL}.manualEntry.unitOptions.amount`)}</option>
                  <option value="percent">{t(`${PAYROLL}.manualEntry.unitOptions.percent`)}</option>
                </NativeSelect>
              </label>
              <div className="flex items-end gap-2">
                <label className="flex-1 text-sm">
                  <div className="mb-1 text-xs text-muted-foreground">{t(`${PAYROLL}.codeMapping.sign`)}</div>
                  <NativeSelect name="sign" className="w-full">
                    <option value="plus">{t(`${PAYROLL}.codeMapping.signPlus`)}</option>
                    <option value="minus">{t(`${PAYROLL}.codeMapping.signMinus`)}</option>
                  </NativeSelect>
                </label>
                <Button variant="default" className="whitespace-nowrap" type="submit">
                  {t("common.save")}
                </Button>
              </div>
            </div>
          </form>
        ) : null}

        {selectedId && mappings.length > 0 ? (
          <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
            <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
              <TableRow>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t(`${PAYROLL}.table.type`)}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t(`${PAYROLL}.codeMapping.internalCode`)}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t(`${PAYROLL}.codeMapping.datevWageType`)}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t(`${PAYROLL}.codeMapping.datevField`)}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t(`${PAYROLL}.codeMapping.unit`)}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t(`${PAYROLL}.codeMapping.signShort`)}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t(`${PAYROLL}.table.status`)}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("common.actions")}</AppTableHead>
              </TableRow>
            </AppTableHeader>
            <TableBody>
              {mappings.map((m) => {
                const rowActions: ListTableRowAction[] = [
                  {
                    id: "toggle-active",
                    label: m.is_active ? t(`${PAYROLL}.codeMapping.active`) : t(`${PAYROLL}.codeMapping.inactive`),
                    onSelect: () => toggleMappingActive(m.id, !m.is_active),
                  },
                  {
                    id: "delete",
                    label: t(`${PAYROLL}.table.delete`),
                    icon: <Trash2 className="size-4" aria-hidden />,
                    onSelect: () => deleteMapping(m.id),
                    variant: "destructive",
                    separatorBefore: true,
                  },
                ];
                return (
                  <AppTableContextRow key={m.id} className={cn(!m.is_active && "opacity-50")} contextMenuActions={rowActions}>
                    <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "overflow-visible")}>
                      <Badge variant="neutral">{t(`${PAYROLL}.lineTypeLabels.${m.internal_line_type}`) || m.internal_line_type}</Badge>
                    </AppTableCell>
                    <AppTableCell className={LIST_TABLE_CELL_MONO_CLASS}>{m.internal_code}</AppTableCell>
                    <AppTableCell className={cn(LIST_TABLE_CELL_MONO_CLASS, "font-medium")}>{m.datev_wage_type}</AppTableCell>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <span className="text-muted-foreground">{m.datev_field || "—"}</span>
                    </AppTableCell>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <span className="text-muted-foreground">{m.unit_handling}</span>
                    </AppTableCell>
                    <AppTableCell className={LIST_TABLE_CELL_MONO_CLASS}>{m.sign === "plus" ? "+" : "−"}</AppTableCell>
                    <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "overflow-visible")}>
                      <button type="button" onClick={() => toggleMappingActive(m.id, !m.is_active)}>
                        <Badge variant={m.is_active ? "success" : "neutral"}>
                          {m.is_active ? t(`${PAYROLL}.codeMapping.active`) : t(`${PAYROLL}.codeMapping.inactive`)}
                        </Badge>
                      </button>
                    </AppTableCell>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      {canConfigure ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-auto px-0 text-xs text-destructive"
                          onClick={() => deleteMapping(m.id)}
                        >
                          {t(`${PAYROLL}.table.delete`)}
                        </Button>
                      ) : null}
                    </AppTableCell>
                  </AppTableContextRow>
                );
              })}
            </TableBody>
          </AppTable>
        ) : null}

        {selectedId && mappings.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">{t(`${PAYROLL}.codeMapping.empty`)}</p>
        ) : null}
      </section>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className={formDialogContentClass} showFullscreenButton={false}>
          <DialogHeader className="shrink-0">
            <DialogTitle>{t(`${S}.dialogTitle`)}</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveTarget} className={formDialogFormClass}>
            <ModalDialogBody variant="form">
            <div className={formDialogFieldStackClass}>
              <Label htmlFor="datev-name">{t("common.name")}</Label>
              <Input id="datev-name" name="name" required placeholder={t(`${PAYROLL}.datevTargets.namePlaceholder`)} />
            </div>
            <div className={formDialogFieldStackClass}>
              <Label htmlFor="datev-program">{t(`${S}.program`)}</Label>
              <NativeSelect id="datev-program" name="program" className="w-full">
                <option value="LODAS">{t(`${PAYROLL}.datevTargets.lodas`)}</option>
                <option value="LUG">{t(`${PAYROLL}.datevTargets.lug`)}</option>
              </NativeSelect>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className={formDialogFieldStackClass}>
                <Label htmlFor="datev-advisor">{t(`${S}.advisorNumber`)}</Label>
                <Input
                  id="datev-advisor"
                  name="advisor_no"
                  required
                  placeholder={t(`${PAYROLL}.datevTargets.advisorPlaceholder`)}
                />
              </div>
              <div className={formDialogFieldStackClass}>
                <Label htmlFor="datev-client">{t(`${S}.clientNumber`)}</Label>
                <Input
                  id="datev-client"
                  name="client_no"
                  required
                  placeholder={t(`${PAYROLL}.datevTargets.clientPlaceholder`)}
                />
              </div>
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
