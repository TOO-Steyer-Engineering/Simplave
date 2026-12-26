"use client";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
type Props = { roleNames: string[] };
type Item = {
 key: string;
 title: string;
 href: string;
 description: string;
 excelRecommended?: boolean;
 enabled: boolean;
 disabledHint?: string;
};
type Group = {
 title: "Import" | "Templates" | "Export";
 items: Item[];
};
function hasAny(roleNames: string[], allowed: string[]): boolean {
 const set = new Set((roleNames ?? []).filter((x): x is string => typeof x === "string"));
 return allowed.some((r) => set.has(r));
}
export default function ImportExportMenu({ roleNames }: Props) {
 const { t } = useI18n();
 const [open, setOpen] = useState(false);
 const rootRef = useRef<HTMLDivElement | null>(null);
 const canExport = useMemo(() => hasAny(roleNames, ["admin", "hr", "office"]), [roleNames]);
 const canImport = useMemo(() => hasAny(roleNames, ["admin", "hr"]), [roleNames]);
 const groups: Group[] = useMemo(() => {
 return [
 {
 title: "Import",
 items: [
 {
 key: "import_ui",
 title: t("dashboard.personnel.hrLegacy.employees.importExport.importOpen"),
 href: "/dashboard/hr/employees/import",
 description: t("dashboard.personnel.hrLegacy.employees.importExport.importOpenDesc"),
 enabled: canImport,
 disabledHint: t("dashboard.personnel.hrLegacy.employees.importExport.disabledHintAdminHr"),
 },
 ],
 },
 {
 title: "Templates",
 items: [
 {
 key: "tpl_std",
 title: t("dashboard.personnel.hrLegacy.employees.importExport.templateCsv"),
 href: "/dashboard/hr/employees/template.csv",
 description: t("dashboard.personnel.hrLegacy.employees.importExport.csvExportDesc"),
 enabled: true,
 },
 {
 key: "tpl_xls",
 title: t("dashboard.personnel.hrLegacy.employees.importExport.templateExcel"),
 href: "/dashboard/hr/employees/template-excel.csv",
 description: t("dashboard.personnel.hrLegacy.employees.importExport.excelDeDesc"),
 excelRecommended: true,
 enabled: true,
 },
 ],
 },
 {
 title: "Export",
 items: [
 {
 key: "exp_std",
 title: t("dashboard.personnel.hrLegacy.employees.importExport.csvExport"),
 href: "/dashboard/hr/employees/export.csv",
 description: t("dashboard.personnel.hrLegacy.employees.importExport.csvExportDesc"),
 enabled: canExport,
 disabledHint: t("dashboard.personnel.hrLegacy.employees.importExport.disabledHintAdminHrOffice"),
 },
 {
 key: "exp_xls",
 title: t("dashboard.personnel.hrLegacy.employees.importExport.csvExportExcelDe"),
 href: "/dashboard/hr/employees/export-excel.csv",
 description: t("dashboard.personnel.hrLegacy.employees.importExport.excelDeDesc"),
 excelRecommended: true,
 enabled: canExport,
 disabledHint: t("dashboard.personnel.hrLegacy.employees.importExport.disabledHintAdminHrOffice"),
 },
 ],
 },
 ];
 }, [canExport, canImport, t]);
 useEffect(() => {
 function onKeyDown(e: KeyboardEvent) {
 if (e.key === "Escape") setOpen(false);
 }
 function onMouseDown(e: MouseEvent) {
 const el = rootRef.current;
 if (!el) return;
 if (!el.contains(e.target as Node)) setOpen(false);
 }
 if (open) {
 window.addEventListener("keydown", onKeyDown);
 window.addEventListener("mousedown", onMouseDown);
 }
 return () => {
 window.removeEventListener("keydown", onKeyDown);
 window.removeEventListener("mousedown", onMouseDown);
 };
 }, [open]);
 return (
 <div ref={rootRef} className="relative">
 <Button variant="outline" size="sm" type="button" onClick={() => setOpen((v) => !v)}
 aria-haspopup="menu"
 aria-expanded={open}
 >
 {t("dashboard.personnel.hrLegacy.employees.importExport.button")}
 </Button>
 {open && (
 <div
 role="menu"
 className="absolute right-0 z-[1000] mt-2 w-[min(420px,calc(100vw-2rem))] rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] shadow-lg"
 >
 <div className="border-b border-[var(--shell-border-subtle)] px-4 py-3">
 <div className="text-sm font-semibold text-[var(--shell-text-primary)]">{t("dashboard.personnel.hrLegacy.employees.importExport.menuTitle")}</div>
 <div className="mt-1 text-xs text-[var(--shell-text-secondary)]">{t("dashboard.personnel.hrLegacy.employees.importExport.excelHint")}</div>
 </div>
 <div className="space-y-3 p-3">
 {groups.map((g) => (
 <div key={g.title} className="rounded-[5px] border border-[var(--shell-border-subtle)]">
 <div className="bg-[var(--color-neutral-100)] px-3 py-2 text-xs font-semibold text-[var(--shell-text-secondary)]">{g.title}</div>
 <div className="divide-y">
 {g.items.map((it) => (
 <div key={it.key} className="px-3 py-2">
 <div className="flex items-start justify-between gap-2">
 <div className="min-w-0">
 <div className="flex flex-wrap items-center gap-2">
 {it.enabled ? (
 <Link
 className="text-sm font-medium text-[var(--shell-text-primary)] hover:underline"
 href={it.href}
 onClick={() => setOpen(false)}
 >
 {it.title}
 </Link>
 ) : (
 <span className="text-sm font-medium text-[var(--shell-text-muted)]">{it.title}</span>
 )}
 {it.excelRecommended ? (
 <span className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] px-2 py-0.5 text-[11px] text-[var(--shell-text-secondary)]">
 {t("dashboard.personnel.hrLegacy.employees.importExport.excelRecommended")}
 </span>
 ) : null}
 </div>
 <div className="mt-1 text-xs text-[var(--shell-text-secondary)]">{it.description}</div>
 {!it.enabled && it.disabledHint ? (
 <div className="mt-1 text-xs text-[var(--shell-text-muted)]">{it.disabledHint}</div>
 ) : null}
 </div>
 {it.enabled ? <span className="text-xs text-[var(--shell-text-muted)]">→</span> : null}
 </div>
 </div>
 ))}
 </div>
 </div>
 ))}
 </div>
 <div className="border-t border-[var(--shell-border-subtle)] px-4 py-2 text-xs text-[var(--shell-text-muted)]">
 {t("dashboard.personnel.hrLegacy.employees.importExport.excelDeFooter")}
 </div>
 </div>
 )}
 </div>
 );
}
