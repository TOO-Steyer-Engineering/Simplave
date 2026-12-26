import { Routes } from "@/lib/routes";

export const AUDIT_LIST_PATH = Routes.hr.audit;

export type AuditListUrlParams = {
  employee?: string;
  entity_type?: string;
  field?: string;
  from?: string;
  to?: string;
  page?: string;
};

export function auditListUrl(params: AuditListUrlParams): string {
  const sp = new URLSearchParams();
  if (params.employee?.trim()) sp.set("employee", params.employee.trim());
  if (params.entity_type?.trim()) sp.set("entity_type", params.entity_type.trim());
  if (params.field?.trim()) sp.set("field", params.field.trim());
  if (params.from?.trim()) sp.set("from", params.from.trim());
  if (params.to?.trim()) sp.set("to", params.to.trim());
  if (params.page && params.page !== "1") sp.set("page", params.page);
  const qs = sp.toString();
  return qs ? `${AUDIT_LIST_PATH}?${qs}` : AUDIT_LIST_PATH;
}

export function auditListFiltersActive(params: AuditListUrlParams): boolean {
  return Boolean(
    params.employee?.trim() ||
      params.entity_type?.trim() ||
      params.field?.trim() ||
      params.from?.trim() ||
      params.to?.trim(),
  );
}

export function auditCsvExportUrl(params: AuditListUrlParams): string {
  const sp = new URLSearchParams();
  if (params.employee?.trim()) sp.set("employee", params.employee.trim());
  if (params.entity_type?.trim()) sp.set("entity_type", params.entity_type.trim());
  if (params.field?.trim()) sp.set("field", params.field.trim());
  if (params.from?.trim()) sp.set("from", params.from.trim());
  if (params.to?.trim()) sp.set("to", params.to.trim());
  const qs = sp.toString();
  return qs
    ? `${AUDIT_LIST_PATH}/export.csv?${qs}`
    : `${AUDIT_LIST_PATH}/export.csv`;
}
