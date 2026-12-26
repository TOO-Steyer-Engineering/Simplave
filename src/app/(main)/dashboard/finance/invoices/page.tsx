import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import { loadEffectiveRegionalSettings } from "@/lib/regional";
import { Routes } from "@/lib/routes";
import {
  FINANCE_INVOICES_LIST_APPROVAL_PENDING_QUERY_KEY,
  FINANCE_INVOICES_LIST_PROJECT_QUERY_KEY,
  isFinanceInvoicesApprovalPendingQueryParamTrue,
  isFinanceInvoicesListProjectIdParam,
} from "@/lib/finance/finance-invoices-list-project-filter";
import FinanceInvoicesClient from "./FinanceInvoicesClient";

type InvoiceRow = {
  id: string;
  invoice_number: string | null;
  status: string;
  total: number;
  total_cents: number | null;
  currency_code: string;
  issue_date: string | null;
  due_date: string | null;
  project_id: string | null;
  finance_customers: { name: string } | { name: string }[] | null;
  projects: { name: string | null; code: string | null } | null;
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function singleSearchParam(raw: string | string[] | undefined): string {
  if (typeof raw === "string") return raw.trim();
  if (Array.isArray(raw) && raw[0]) return String(raw[0]).trim();
  return "";
}

function projectDisplayName(row: { name: string | null; code: string | null }): string {
  const name = row.name?.trim();
  const code = row.code?.trim();
  if (name && code) return `${name} (${code})`;
  return name || code || "";
}

function redirectToCore(params: Record<string, string | string[] | undefined>): never {
  const next = new URLSearchParams();
  for (const [key, raw] of Object.entries(params)) {
    if (Array.isArray(raw)) {
      for (const v of raw) next.append(key, String(v));
    } else if (typeof raw === "string" && raw.length > 0) {
      next.set(key, raw);
    }
  }
  const suffix = next.toString();
  redirect(suffix ? `${Routes.finance.invoicesCore}?${suffix}` : Routes.finance.invoicesCore);
}

export default async function FinanceInvoicesLegacyListRedirectPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const params = await searchParams;
  const projectParamRaw = singleSearchParam(params[FINANCE_INVOICES_LIST_PROJECT_QUERY_KEY]);
  const approvalPendingRaw = singleSearchParam(params[FINANCE_INVOICES_LIST_APPROVAL_PENDING_QUERY_KEY]);
  const approvalPendingRequested =
    approvalPendingRaw.length > 0 && isFinanceInvoicesApprovalPendingQueryParamTrue(approvalPendingRaw);

  if (!projectParamRaw && !approvalPendingRequested) {
    redirectToCore(params);
  }

  const { data: invoices, error } = await supabase
    .from("finance_invoices")
    .select(
      "id, invoice_number, status, total, total_cents, currency_code, issue_date, due_date, project_id, finance_customers(name), projects(name, code)",
    )
    .order("created_at", { ascending: false });

  const { data: customers } = await supabase
    .from("finance_customers")
    .select("id, name")
    .eq("is_active", true)
    .order("name");
  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = profile?.tenant_id as string | undefined;
  const { data: projects } = tenantId
    ? await supabase.from("projects").select("id, name, code").eq("tenant_id", tenantId).order("name")
    : { data: null };

  let projectListFilter: { id: string; label: string } | undefined;
  let projectFilterParamInvalid = false;
  let approvalPendingFilterActive = false;
  let pendingApprovalInvoiceIds: readonly string[] = [];

  if (projectParamRaw) {
    if (!tenantId || !isFinanceInvoicesListProjectIdParam(projectParamRaw)) {
      projectFilterParamInvalid = true;
    } else {
      const { data: projRow } = await supabase
        .from("projects")
        .select("id, name, code")
        .eq("tenant_id", tenantId)
        .eq("id", projectParamRaw)
        .maybeSingle();
      if (projRow?.id) {
        const label = projectDisplayName(projRow);
        projectListFilter = { id: projRow.id, label: label || projRow.id };
      } else {
        projectFilterParamInvalid = true;
      }
    }
  }

  if (approvalPendingRequested && tenantId) {
    approvalPendingFilterActive = true;
    let pendingQuery = supabase
      .from("finance_invoice_project_approvals")
      .select("invoice_id")
      .eq("tenant_id", tenantId)
      .eq("approval_state", "pending");
    if (projectListFilter) {
      pendingQuery = pendingQuery.eq("project_id", projectListFilter.id);
    }
    const { data: pendRows } = await pendingQuery;
    pendingApprovalInvoiceIds = (pendRows ?? [])
      .map((r) => (typeof r.invoice_id === "string" ? r.invoice_id : ""))
      .filter((id) => id.length > 0);
  }

  const regionalSettings = await loadEffectiveRegionalSettings(supabase, profile?.tenant_id);

  return (
    <div className="space-y-4">
      <FinanceInvoicesClient
        invoices={(invoices ?? []) as unknown as InvoiceRow[]}
        customers={(customers ?? []) as Array<{ id: string; name: string }>}
        projects={(projects ?? []) as Array<{ id: string; name: string | null; code: string | null }>}
        regionalSettings={regionalSettings}
        error={error?.message}
        projectListFilter={projectListFilter}
        projectFilterParamInvalid={projectFilterParamInvalid}
        approvalPendingFilterActive={approvalPendingFilterActive}
        pendingApprovalInvoiceIds={pendingApprovalInvoiceIds}
      />
    </div>
  );
}
