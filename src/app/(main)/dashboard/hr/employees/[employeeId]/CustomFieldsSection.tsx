"use client";
import { useI18n } from "@/i18n/I18nProvider";
import type { CustomFieldRow, CustomFieldValueRow } from "./types";
import { upsertCustomFields } from "./actions";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/ui/date-picker";
import { NativeSelect } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
type Props = {
 employeeId: string;
 customFields: CustomFieldRow[];
 customFieldValues: CustomFieldValueRow[];
 canEdit: boolean;
};
type ValueShape = {
 value_text: string | null;
 value_number: string | number | null;
 value_bool: boolean | null;
 value_date: string | null;
 value_json: unknown | null;
};
function resolveType(t: string): "text" | "number" | "bool" | "date" | "json" | "select" | "multiselect" {
 const x = (t || "").toLowerCase();
 if (x === "number") return "number";
 if (x === "bool" || x === "boolean") return "bool";
 if (x === "date") return "date";
 if (x === "json" || x === "jsonb") return "json";
 if (x === "select") return "select";
 if (x === "multiselect") return "multiselect";
 return "text";
}
function choicesFromOptions(opts: unknown): Array<{ value: string; label: string }> {
 if (!opts) return [];
 if (Array.isArray(opts)) {
 const out: Array<{ value: string; label: string }> = [];
 for (const it of opts) {
 if (typeof it === "string") out.push({ value: it, label: it });
 else if (it && typeof it === "object") {
 const o = it as { value?: unknown; label?: unknown };
 if (typeof o.value === "string") out.push({ value: o.value, label: typeof o.label === "string" ? o.label : o.value });
 }
 }
 return out;
 }
 if (opts && typeof opts === "object") {
 const o = opts as { choices?: unknown };
 return choicesFromOptions(o.choices);
 }
 return [];
}
function isoDate(x: string | null | undefined): string {
 if (!x) return "";
 return x.length >= 10 ? x.slice(0, 10) : x;
}
const BASE = "dashboard.personnel.hrLegacy.employees.detail.custom" as const;
export default function CustomFieldsSection(props: Props) {
 const { t } = useI18n();
 const valueByFieldId: Record<string, ValueShape> = {};
 for (const v of props.customFieldValues ?? []) {
 valueByFieldId[v.custom_field_id] = {
 value_text: v.value_text ?? null,
 value_number: v.value_number ?? null,
 value_bool: v.value_bool ?? null,
 value_date: v.value_date ?? null,
 value_json: v.value_json ?? null,
 };
 }
 return (
 <section className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4 space-y-4">
 <div className="text-sm font-semibold">{t(`${BASE}.sectionTitle`)}</div>
 {props.customFields.length === 0 ? (
 <div className="text-sm text-[var(--shell-text-secondary)]">{t(`${BASE}.noFields`)}</div>
 ) : (
 <form action={(fd) => upsertCustomFields(props.employeeId, fd)} className="grid grid-cols-1 gap-3">
 {props.customFields.map((f) => {
 const v = valueByFieldId[f.id];
 const fieldType = resolveType(String(f.field_type));
 const name = "cf__" + f.field_key;
 if (fieldType === "bool") {
 return (
 <label key={f.id} className="text-sm flex items-center gap-2">
 <input type="checkbox" name={name} defaultChecked={v?.value_bool === true} disabled={!props.canEdit}  className="size-4 rounded-[5px] border border-input" />
 <span>
 {f.label}
 {f.is_required ? " *" : ""}
 </span>
 </label>
 );
 }
 if (fieldType === "date") {
 return (
 <label key={f.id} className="text-sm">
 <div className="mb-1">
 {f.label}
 {f.is_required ? " *" : ""}
 </div>
 <DatePicker className="w-full" defaultValue={isoDate(v?.value_date)} disabled={!props.canEdit} />
 </label>
 );
 }
 if (fieldType === "number") {
 const nv = v?.value_number;
 const nvs = nv === null || nv === undefined ? "" : String(nv);
 return (
 <label key={f.id} className="text-sm">
 <div className="mb-1">
 {f.label}
 {f.is_required ? " *" : ""}
 </div>
 <Input type="number" step="any" name={name} defaultValue={nvs} className="w-full" disabled={!props.canEdit}  />
 </label>
 );
 }
 if (fieldType === "select") {
 const choices = choicesFromOptions(f.options);
 return (
 <label key={f.id} className="text-sm">
 <div className="mb-1">
 {f.label}
 {f.is_required ? " *" : ""}
 </div>
 <NativeSelect name={name} defaultValue={v?.value_text ?? ""} className="w-full" disabled={!props.canEdit}>
 <option value="">—</option>
 {choices.map((c) => (
 <option key={c.value} value={c.value}>
 {c.label}
 </option>
 ))}
 </NativeSelect>
 </label>
 );
 }
 if (fieldType === "multiselect") {
 const cur = Array.isArray(v?.value_json) ? (v?.value_json as unknown[]).map((x) => String(x)) : [];
 return (
 <label key={f.id} className="text-sm">
 <div className="mb-1">
 {f.label}
 {f.is_required ? " *" : ""}
 </div>
 <div className="text-xs text-[var(--shell-text-secondary)] mb-1">{t(`${BASE}.commaSeparatedHint`)}</div>
 <Input type="text" name={name} defaultValue={cur.join(", ")} className="w-full" disabled={!props.canEdit}  />
 </label>
 );
 }
 if (fieldType === "json") {
 const cur = v?.value_json ? JSON.stringify(v.value_json, null, 2) : "";
 return (
 <label key={f.id} className="text-sm">
 <div className="mb-1">
 {f.label}
 {f.is_required ? " *" : ""}
 </div>
 <Textarea name={name} defaultValue={cur} className="w-full font-mono text-xs" rows={4} disabled={!props.canEdit} />
 </label>
 );
 }
 return (
 <label key={f.id} className="text-sm">
 <div className="mb-1">
 {f.label}
 {f.is_required ? " *" : ""}
 </div>
 <Input type="text" name={name} defaultValue={v?.value_text ?? ""} className="w-full" disabled={!props.canEdit}  />
 </label>
 );
 })}
 <div>
 <button className="rounded-[5px] border px-3 py-2 text-sm" disabled={!props.canEdit} type="submit">
 {t(`${BASE}.save`)}
 </button>
 </div>
 </form>
 )}
 <div className="text-xs text-[var(--shell-text-secondary)]">{t(`${BASE}.schemaHint`)}</div>
 </section>
 );
}
