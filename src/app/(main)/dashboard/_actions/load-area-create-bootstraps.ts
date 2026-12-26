"use server";

import { requireRequestAccessContext } from "@/lib/server/request-context";
import {
  requireCrmRead,
  requireFinanceRead,
  requireProjectsRead,
  requireHrRead,
} from "@/lib/permissions/requirePermission";
import {
  ensureCrmPipelineStages,
  loadCrmOwnerOptions,
  loadCrmPipelineStages,
} from "@/lib/crm/crm-server";
import type { CrmOwnerOption, CrmPipelineStage } from "@/lib/crm/types";
import { loadFinanceDocumentCreateOptions } from "@/lib/finance/load-finance-document-create-options.server";
import type { FinanceDocumentCreateFormOptions } from "@/lib/finance/finance-document-create-types";
import type {
  ProjectCustomerOption,
  ProjectFinanceLinkOption,
} from "@/components/projects/ProjectCreateDialog";
import { peekCoreSequenceNumber } from "@/lib/sequences/peek";
import { ensureDefaultNumberSequences } from "@/lib/sequences/ensure-defaults.server";
import { loadProjectMembersBrowseData } from "@/app/(main)/dashboard/projects/members/_lib/load-project-members-browse-data";
import type {
  ProjectMemberBrowseRow,
  ProjectMemberEmployeeOption,
  ProjectMemberProjectOption,
  ProjectMemberVendorOption,
} from "@/app/(main)/dashboard/projects/members/_lib/project-members-types";

export type AreaCreateCrmBootstrap = {
  stages: CrmPipelineStage[];
  ownerOptions: CrmOwnerOption[];
  defaultStageId: string;
  defaultOwnerUserId: string;
};

export type AreaCreatePartnerBootstrap = {
  customers: { id: string; name: string }[];
  vendors: { id: string; name: string }[];
};

export type AreaCreateMemberBootstrap = {
  projects: ProjectMemberProjectOption[];
  employees: ProjectMemberEmployeeOption[];
  vendors: ProjectMemberVendorOption[];
  existingRows: ProjectMemberBrowseRow[];
};

export type AreaCreateFinanzenBootstrap = {
  options: FinanceDocumentCreateFormOptions;
  vendors: { id: string; name: string; vendor_number: string | null }[];
  projects: { id: string; code: string | null; name: string | null }[];
};

export type AreaCreateProjekteBootstrap = {
  tenantId: string;
  customers: ProjectCustomerOption[];
  offers: ProjectFinanceLinkOption[];
  orders: ProjectFinanceLinkOption[];
  canLinkFinance: boolean;
};

export type AreaCreatePersonalBootstrap = {
  departments: { id: string; name: string }[];
  locations: { id: string; name: string }[];
  managers: { id: string; label: string }[];
  costCenters: { id: string; code: string; name: string }[];
  suggestedEmployeeNumber: string | null;
  payrollLegalEntities: { id: string; name: string }[];
  payrollEmployees: { id: string; first_name: string | null; last_name: string | null }[];
};

export async function loadAreaCreateCrmBootstrapAction(): Promise<AreaCreateCrmBootstrap> {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, tenantId, user } = ctx;
  if (!tenantId) {
    return { stages: [], ownerOptions: [], defaultStageId: "", defaultOwnerUserId: "" };
  }
  await requireCrmRead(supabase);
  await ensureCrmPipelineStages(supabase, tenantId);
  const [stages, ownerOptions] = await Promise.all([
    loadCrmPipelineStages(supabase),
    loadCrmOwnerOptions(supabase, tenantId),
  ]);
  return {
    stages,
    ownerOptions,
    defaultStageId: stages[0]?.id ?? "",
    defaultOwnerUserId: user.id,
  };
}

export async function loadAreaCreateMemberBootstrapAction(): Promise<AreaCreateMemberBootstrap> {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, tenantId } = ctx;
  if (!tenantId) {
    return { projects: [], employees: [], vendors: [], existingRows: [] };
  }
  await requireProjectsRead(supabase);
  const browse = await loadProjectMembersBrowseData(supabase, tenantId);
  return {
    projects: browse.projects,
    employees: browse.employees,
    vendors: browse.vendors,
    existingRows: browse.rows,
  };
}

export async function loadAreaCreatePartnerBootstrapAction(): Promise<AreaCreatePartnerBootstrap> {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, tenantId } = ctx;
  if (!tenantId) return { customers: [], vendors: [] };
  await requireFinanceRead(supabase);
  const [customersRes, vendorsRes] = await Promise.all([
    supabase.schema("finance").from("customers").select("id, name").eq("status", "active").order("name"),
    supabase.schema("finance").from("vendors").select("id, name").order("name"),
  ]);
  return {
    customers: (customersRes.data ?? []) as { id: string; name: string }[],
    vendors: (vendorsRes.data ?? []) as { id: string; name: string }[],
  };
}

export async function loadAreaCreateFinanzenBootstrapAction(): Promise<AreaCreateFinanzenBootstrap> {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, tenantId } = ctx;
  if (!tenantId) {
    return { options: { customers: [] }, vendors: [], projects: [] };
  }
  await requireFinanceRead(supabase);
  const [options, vendorsRes, projectsRes] = await Promise.all([
    loadFinanceDocumentCreateOptions(supabase, {
      customers: true,
      offers: true,
      orders: true,
      invoices: true,
    }),
    supabase.schema("finance").from("vendors").select("id, name, vendor_number").order("name"),
    supabase.from("projects").select("id, code, name").eq("tenant_id", tenantId).order("name"),
  ]);
  return {
    options,
    vendors: (vendorsRes.data ?? []) as {
      id: string;
      name: string;
      vendor_number: string | null;
    }[],
    projects: (projectsRes.data ?? []) as {
      id: string;
      code: string | null;
      name: string | null;
    }[],
  };
}

export async function loadAreaCreateProjekteBootstrapAction(): Promise<AreaCreateProjekteBootstrap> {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, tenantId } = ctx;
  if (!tenantId) {
    return { tenantId: "", customers: [], offers: [], orders: [], canLinkFinance: false };
  }
  await requireProjectsRead(supabase);
  const [customersRes, offersRes, ordersRes] = await Promise.all([
    supabase
      .schema("finance")
      .from("customers")
      .select("id, name, customer_number")
      .eq("status", "active")
      .order("name"),
    supabase
      .schema("finance")
      .from("offers")
      .select("id, offer_number, customer_id, subject")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .schema("finance")
      .from("orders")
      .select("id, order_number, customer_id, subject")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);
  return {
    tenantId,
    customers: (customersRes.data ?? []).map((c) => ({
      id: c.id as string,
      name: c.name as string,
      customer_number: (c.customer_number as string | null) ?? null,
    })),
    offers: (offersRes.data ?? []).map((o) => ({
      id: o.id as string,
      label: (o.offer_number as string) || (o.id as string),
      customer_id: (o.customer_id as string | null) ?? null,
      subject: (o.subject as string | null) ?? null,
    })),
    orders: (ordersRes.data ?? []).map((o) => ({
      id: o.id as string,
      label: (o.order_number as string) || (o.id as string),
      customer_id: (o.customer_id as string | null) ?? null,
      subject: (o.subject as string | null) ?? null,
    })),
    canLinkFinance: true,
  };
}

export async function loadAreaCreatePersonalBootstrapAction(): Promise<AreaCreatePersonalBootstrap> {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, tenantId } = ctx;
  if (!tenantId) {
    return {
      departments: [],
      locations: [],
      managers: [],
      costCenters: [],
      suggestedEmployeeNumber: null,
      payrollLegalEntities: [],
      payrollEmployees: [],
    };
  }
  await requireHrRead(supabase);
  await ensureDefaultNumberSequences(supabase);
  const [depts, locs, emps, ccs, suggested, legalEntities, payrollEmployees] = await Promise.all([
    supabase.from("departments").select("id, name").eq("tenant_id", tenantId).order("name"),
    supabase.from("locations").select("id, name").eq("tenant_id", tenantId).order("name"),
    supabase
      .from("employees")
      .select("id, first_name, last_name, employee_number")
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .order("last_name"),
    supabase.from("cost_centers").select("id, code, name").eq("tenant_id", tenantId).order("code"),
    peekCoreSequenceNumber(supabase, "employee").catch(() => null),
    supabase
      .from("hr_core_legal_entities")
      .select("id, name")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("hr_core_employees")
      .select("id, first_name, last_name")
      .eq("is_active", true)
      .order("last_name"),
  ]);
  return {
    departments: (depts.data ?? []) as { id: string; name: string }[],
    locations: (locs.data ?? []) as { id: string; name: string }[],
    managers: (emps.data ?? []).map((e) => ({
      id: e.id as string,
      label:
        [e.first_name, e.last_name].filter(Boolean).join(" ") ||
        (e.employee_number as string) ||
        (e.id as string),
    })),
    costCenters: (ccs.data ?? []) as { id: string; code: string; name: string }[],
    suggestedEmployeeNumber: suggested,
    payrollLegalEntities: (legalEntities.data ?? []) as { id: string; name: string }[],
    payrollEmployees: (payrollEmployees.data ?? []) as {
      id: string;
      first_name: string | null;
      last_name: string | null;
    }[],
  };
}

export type AreaCreateOrgBootstrap = {
  departments: import("@/app/(main)/dashboard/org/chart/_lib/org-chart-types").OrgChartDepartment[];
  people: import("@/app/(main)/dashboard/org/chart/_lib/org-chart-types").OrgChartPerson[];
};

export async function loadAreaCreateOrgBootstrapAction(): Promise<AreaCreateOrgBootstrap> {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, tenantId, roles } = ctx;
  if (!tenantId) return { departments: [], people: [] };
  const { loadOrgChartContext } = await import(
    "@/app/(main)/dashboard/org/chart/_lib/load-org-chart-context"
  );
  const data = await loadOrgChartContext(supabase, tenantId, roles);
  return { departments: data.departments, people: data.people };
}
