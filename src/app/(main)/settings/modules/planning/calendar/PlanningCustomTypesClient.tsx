"use client";
import React, { useState, useTransition } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { updateTenantCustomPlanningTypeDefaultHours } from "@/app/(main)/dashboard/settings/planning/actions";

export type CustomTypeRow = {
 id: string;
 code: string | null;
 label: string;
 default_hours: number | null;
};

type Props = { rows: CustomTypeRow[]; canEdit: boolean };

export default function PlanningCustomTypesClient(props: Props) {
 const { t } = useI18n();
 const [isPending, startTransition] = useTransition();
 const [local, setLocal] = useState<CustomTypeRow[]>(props.rows ?? []);

 function updateRow(id: string, patch: Partial<CustomTypeRow>) {
 setLocal((cur) => cur.map((r) => (r.id === id ? { ...r, ...patch } : r)));
 }

 return (
 <div className="mt-8 rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)]">
 <h2 className="border-b px-3 py-2 text-sm font-semibold text-[var(--shell-text-primary)]">
 {t("settings.planningTypes.customTypesTitle")}
 </h2>
 <div className="overflow-auto">
 <table className="min-w-[640px] w-full border-separate border-spacing-0 text-sm">
 <thead className="bg-[var(--shell-card-bg)] sticky top-0">
 <tr>
 <th className="border-b px-3 py-2 text-left text-xs font-semibold text-[var(--shell-text-secondary)]">{t("common.code")}</th>
 <th className="border-b px-3 py-2 text-left text-xs font-semibold text-[var(--shell-text-secondary)]">{t("common.label")}</th>
 <th className="border-b px-3 py-2 text-left text-xs font-semibold text-[var(--shell-text-secondary)]">{t("settings.planningTypes.defaultHours")}</th>
 </tr>
 </thead>
 <tbody>
 {(local ?? []).length ? (
 (local ?? []).map((r) => {
 const dv = r.default_hours != null && Number.isFinite(r.default_hours) ? String(r.default_hours) : "";
 return (
 <tr key={r.id} className="hover:bg-[var(--shell-nav-hover-bg)] dark:hover:bg-gray-800">
 <td className="border-b px-3 py-2 align-middle font-mono text-xs">{r.code ?? "—"}</td>
 <td className="border-b px-3 py-2 align-middle">{r.label}</td>
 <td className="border-b px-3 py-2 align-middle">
 <input
 key={`cdh-${r.id}-${dv}`}
 className="h-9 w-[120px] rounded-[5px] border px-2 text-sm"
 inputMode="decimal"
 placeholder={t("settings.planningTypes.defaultHoursEmpty")}
 defaultValue={dv}
 disabled={isPending || !props.canEdit}
 onBlur={(e) => {
 const s = e.target.value.trim();
 const n = s === "" ? null : Number(s.replace(",", "."));
 if (s !== "" && !Number.isFinite(n)) return;
 updateRow(r.id, { default_hours: n });
 startTransition(async () => {
 await updateTenantCustomPlanningTypeDefaultHours({ customTypeId: r.id, defaultHours: n });
 });
 }}
 />
 </td>
 </tr>
 );
 })
 ) : (
 <tr>
 <td colSpan={3} className="border-b px-3 py-4 text-sm text-[var(--shell-text-muted)]">
 {t("settings.planningTypes.noCustomTypes")}
 </td>
 </tr>
 )}
 </tbody>
 </table>
 </div>
 </div>
 );
}
