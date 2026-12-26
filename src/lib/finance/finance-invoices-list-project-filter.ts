/**
 * FPBW2 — Begrenzter Handoff: Finance-Rechnungsliste optional nach `project_id` filtern (GET-Parameter),
 * tenant-geprüft auf der Serverseite. Keine neue Ausführungslogik in Projects.
 *
 * FPBW3 — Zusatz `approvalPending=1`: Liste auf Rechnungen mit
 * `finance_invoice_project_approvals.approval_state = pending` (serverseitig geladene IDs).
 * Mit gültigem `projectId` auf ein Projekt begrenzt; ohne `projectId` tenant-weit (Dashboard-Drilldown).
 */

import { Routes } from "@/lib/routes";

export const FINANCE_INVOICES_LIST_PROJECT_QUERY_KEY = "projectId" as const;
export const FINANCE_INVOICES_LIST_APPROVAL_PENDING_QUERY_KEY = "approvalPending" as const;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isFinanceInvoicesListProjectIdParam(raw: string): boolean {
  return UUID_RE.test(raw.trim());
}

export function buildFinanceInvoicesListHrefForProject(projectId: string): string {
  const q = new URLSearchParams();
  q.set(FINANCE_INVOICES_LIST_PROJECT_QUERY_KEY, projectId.trim());
  return `${Routes.finance.invoices}?${q.toString()}`;
}

/** Deep-Link: Finance-Rechnungsliste, Projekt + nur Zeilen mit ausstehender Projekt-Freigabe (kanonisch pending). */
export function buildFinanceInvoicesPendingApprovalListHref(projectId: string): string {
  const q = new URLSearchParams();
  q.set(FINANCE_INVOICES_LIST_PROJECT_QUERY_KEY, projectId.trim());
  q.set(FINANCE_INVOICES_LIST_APPROVAL_PENDING_QUERY_KEY, "1");
  return `${Routes.finance.invoices}?${q.toString()}`;
}

/** Deep-Link: tenant-weite pending-Freigaben (Dashboard/Leitstand). */
export function buildFinanceInvoicesPendingApprovalTenantHref(): string {
  const q = new URLSearchParams();
  q.set(FINANCE_INVOICES_LIST_APPROVAL_PENDING_QUERY_KEY, "1");
  return `${Routes.finance.invoices}?${q.toString()}`;
}

export function isFinanceInvoicesApprovalPendingQueryParamTrue(raw: string): boolean {
  const v = raw.trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes";
}

export function filterFinanceInvoiceRowsByProjectId<T extends { project_id: string | null }>(
  rows: readonly T[],
  projectId: string
): T[] {
  const id = projectId.trim();
  return rows.filter((r) => r.project_id === id);
}

export function filterFinanceInvoiceRowsByPendingApprovalIds<T extends { id: string }>(
  rows: readonly T[],
  pendingInvoiceIds: ReadonlySet<string>,
): T[] {
  return rows.filter((r) => pendingInvoiceIds.has(r.id));
}

export function filterFinanceInvoiceRowsByProjectAndPendingApprovalIds<
  T extends { id: string; project_id: string | null },
>(rows: readonly T[], projectId: string, pendingInvoiceIds: ReadonlySet<string>): T[] {
  const byProject = filterFinanceInvoiceRowsByProjectId(rows, projectId);
  return filterFinanceInvoiceRowsByPendingApprovalIds(byProject, pendingInvoiceIds);
}
