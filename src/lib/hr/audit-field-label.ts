import { employeeDetailHref } from "@/lib/hr/employee-detail-href";
import { Routes } from "@/lib/routes";

type Translate = (key: string, vars?: Record<string, string | number>) => string;

const FIELD_LABEL_PREFIX = "dashboard.personnel.hrCore.audit.fieldLabels" as const;

export function hrAuditFieldLabelKey(field: string): string {
  return `${FIELD_LABEL_PREFIX}.${field}`;
}

export function hrAuditFieldLabel(
  field: string | null | undefined,
  t: Translate,
): string {
  if (!field) return "—";
  const key = hrAuditFieldLabelKey(field);
  const val = t(key);
  return val !== key ? val : field;
}

export function hrAuditEntryHref(
  entityType: string,
  entityId: string | null | undefined,
): string {
  if (!entityId) return Routes.hr.audit;
  if (entityType === "document") return employeeDetailHref(entityId, "documents");
  if (entityType === "employment") return employeeDetailHref(entityId, "employment");
  return employeeDetailHref(entityId, "core");
}
