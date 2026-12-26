"use client";
import React, { useMemo, useState, useTransition } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { updatePlanningTypeSettings } from "./actions";
import { Checkbox } from "@/components/ui/checkbox";
type Row = {
 id: string;
 code: string;
 label_default: string;
 allows_project: boolean;
 sort_order_default: number;
 is_enabled: boolean;
 is_favorite: boolean;
 label_override: string | null;
 sort_order_override: number | null;
 color_hex: string | null;
 default_hours: number | null;
};
type Props = { rows: Row[]; canEditDefaultHours?: boolean };
function safeHex(v: string | null | undefined) {
 const s = String(v ?? "").trim();
 if (!s) return "#E5E7EB";
 const x = s.startsWith("#") ? s : `#${s}`;
 return /^#[0-9a-fA-F]{6}$/.test(x) ? x : "#E5E7EB";
}
function normalizeSortOrder(raw: string): number | null {
 const s = String(raw ?? "").trim();
 if (!s) return null;
 if (!/^\d+$/.test(s)) return null;
 const n = Number(s);
 return Number.isFinite(n) ? n : null;
}
export default function PlanningTypesClient(props: Props) {
 const { t } = useI18n();
 const [isPending, startTransition] = useTransition();
 const [local, setLocal] = useState<Row[]>(props.rows ?? []);
 const byId = useMemo(() => {
 const m = new Map<string, Row>();
 for (const r of local) m.set(r.id, r);
 return m;
 }, [local]);
 function updateRow(id: string, patch: Partial<Row>) {
 setLocal((cur) => cur.map((r) => (r.id === id ? { ...r, ...patch } : r)));
 }
 async function persist(id: string, patch: Partial<Row>) {
 const r = byId.get(id);
 if (!r) return;
 startTransition(async () => {
 const payload: Parameters<typeof updatePlanningTypeSettings>[0] = {
 systemTypeId: id,
 isEnabled: patch.is_enabled ?? r.is_enabled,
 isFavorite: patch.is_favorite ?? r.is_favorite,
 labelOverride: patch.label_override ?? r.label_override,
 sortOrderOverride: patch.sort_order_override ?? r.sort_order_override,
 colorHex: patch.color_hex ?? r.color_hex,
 };
 if (props.canEditDefaultHours && patch.default_hours !== undefined) {
 payload.defaultHours = patch.default_hours;
 }
 await updatePlanningTypeSettings(payload);
 });
 }
 return (
 <div className="rounded-xl border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)]">
 <div className="overflow-auto">
 <table className="min-w-[900px] w-full border-separate border-spacing-0 text-sm">
 <thead className="bg-[var(--shell-card-bg)] sticky top-0">
 <tr>
 <th className="border-b px-3 py-2 text-left text-xs font-semibold text-[var(--shell-text-secondary)]">{t("common.active")}</th>
 <th className="border-b px-3 py-2 text-left text-xs font-semibold text-[var(--shell-text-secondary)]">{t("settings.planningTypes.favorite")}</th>
 <th className="border-b px-3 py-2 text-left text-xs font-semibold text-[var(--shell-text-secondary)]">{t("common.code")}</th>
 <th className="border-b px-3 py-2 text-left text-xs font-semibold text-[var(--shell-text-secondary)]">{t("common.label")}</th>
 <th className="border-b px-3 py-2 text-left text-xs font-semibold text-[var(--shell-text-secondary)]">{t("settings.planningTypes.color")}</th>
 <th className="border-b px-3 py-2 text-left text-xs font-semibold text-[var(--shell-text-secondary)]">{t("settings.planningTypes.sortOrder")}</th>
 <th className="border-b px-3 py-2 text-left text-xs font-semibold text-[var(--shell-text-secondary)]">{t("settings.planningTypes.defaultHours")}</th>
 <th className="border-b px-3 py-2 text-left text-xs font-semibold text-[var(--shell-text-secondary)]">{t("settings.planningTypes.projectAllowed")}</th>
 </tr>
 </thead>
 <tbody>
 {(local ?? []).map((r) => {
 const labelValue = r.label_override ?? "";
 const sortValue = r.sort_order_override != null ? String(r.sort_order_override) : "";
 const defaultHoursValue = r.default_hours != null ? String(r.default_hours) : "";
 const color = safeHex(r.color_hex);
 return (
 <tr key={r.id} className="hover:bg-[var(--shell-nav-hover-bg)] dark:hover:bg-gray-800">
 <td className="border-b px-3 py-2 align-middle">
 <Checkbox
 checked={!!r.is_enabled}
 disabled={isPending}
 onCheckedChange={(checked) => {
 const v = Boolean(checked);
 updateRow(r.id, { is_enabled: v });
 persist(r.id, { is_enabled: v });
 }}
 />
 </td>
 <td className="border-b px-3 py-2 align-middle">
 <Checkbox
 checked={!!r.is_favorite}
 disabled={isPending}
 onCheckedChange={(checked) => {
 const v = Boolean(checked);
 updateRow(r.id, { is_favorite: v });
 persist(r.id, { is_favorite: v });
 }}
 />
 </td>
 <td className="border-b px-3 py-2 align-middle font-mono text-xs text-[var(--shell-text-primary)]">{r.code}</td>
 <td className="border-b px-3 py-2 align-middle">
 <div className="text-xs text-[var(--shell-text-muted)]">{t("settings.planningTypes.labelDefault", { label: r.label_default })}</div>
 <input
 className="mt-1 h-9 w-full rounded-lg border px-2 text-sm"
 placeholder={t("settings.planningTypes.overridePlaceholder")}
 value={labelValue}
 disabled={isPending}
 onChange={(e) => updateRow(r.id, { label_override: e.target.value })}
 onBlur={(e) => {
 const v = e.target.value;
 persist(r.id, { label_override: v.trim() ? v : null });
 }}
 />
 </td>
 <td className="border-b px-3 py-2 align-middle">
 <div className="flex items-center gap-3">
 <input
 type="color"
 value={color}
 disabled={isPending}
 onChange={(e) => {
 const v = e.target.value;
 updateRow(r.id, { color_hex: v });
 }}
 onBlur={(e) => {
 const v = (e.target as HTMLInputElement).value;
 persist(r.id, { color_hex: v });
 }}
 />
 <div className="text-xs font-mono text-[var(--shell-text-secondary)]">{color.toUpperCase()}</div>
 </div>
 </td>
 <td className="border-b px-3 py-2 align-middle">
 <input
 className="h-9 w-[140px] rounded-lg border px-2 text-sm"
 inputMode="numeric"
 placeholder={String(r.sort_order_default)}
 defaultValue={sortValue}
 disabled={isPending}
 onBlur={(e) => {
 const n = normalizeSortOrder(e.target.value);
 updateRow(r.id, { sort_order_override: n });
 persist(r.id, { sort_order_override: n });
 }}
 />
 <div className="mt-1 text-[11px] text-[var(--shell-text-muted)]">
 {t("settings.planningTypes.emptyDefault", { n: r.sort_order_default })}
 </div>
 </td>
 <td className="border-b px-3 py-2 align-middle">
 <input
 key={`dh-${r.id}-${defaultHoursValue}`}
 className="h-9 w-[120px] rounded-lg border px-2 text-sm"
 inputMode="decimal"
 placeholder={t("settings.planningTypes.defaultHoursEmpty")}
 defaultValue={defaultHoursValue}
 disabled={isPending || !props.canEditDefaultHours}
 onBlur={(e) => {
 const s = e.target.value.trim();
 const n = s === "" ? null : Number(s.replace(",", "."));
 if (s !== "" && !Number.isFinite(n)) return;
 updateRow(r.id, { default_hours: n });
 persist(r.id, { default_hours: n });
 }}
 />
 <div className="mt-1 text-[11px] text-[var(--shell-text-muted)]">{t("settings.planningTypes.defaultHoursHint")}</div>
 </td>
 <td className="border-b px-3 py-2 align-middle">
 <span className="text-xs text-[var(--shell-text-secondary)]">{r.allows_project ? t("common.yes") : t("common.no")}</span>
 </td>
 </tr>
 );
 })}
 </tbody>
 </table>
 </div>
 </div>
 );
}
