import type { SupabaseClient } from "@supabase/supabase-js";
import { loadProjectHoursRows } from "@/lib/projects/project-hours-daily";
import type { ProjectFormInitial } from "@/components/projects/ProjectFormDialog";
import type {
  ProjectCustomerOption,
  ProjectFinanceLinkOption,
} from "@/components/projects/ProjectCreateDialog";
import { hasAnyPermission, hasPermission } from "@/lib/permissions/requirePermission";
import { loadEntityDocumentMenuCapabilities } from "@/lib/documents/load-entity-document-menu-capabilities.server";
import { loadFinanceDocumentCreateOptions } from "@/lib/finance/load-finance-document-create-options.server";
import type { EntityDocumentMenuCapabilities } from "@/lib/documents/entity-document-context";
import type { FinanceDocumentCreateFormOptions } from "@/lib/finance/finance-document-create-types";

export const PROJECT_BROWSE_SELECT =
  "id, code, name, is_active, status, updated_at, description, start_date, end_date, actual_start_date, actual_end_date, budget_hours, is_billable, customer_name, legal_entity_id, finance_customer_id, photo_url";

export type ProjectBrowseRow = {
  id: string;
  code: string | null;
  name: string;
  is_active: boolean;
  status: string | null;
  updated_at: string;
  description: string | null;
  start_date: string | null;
  end_date: string | null;
  actual_start_date: string | null;
  actual_end_date: string | null;
  budget_hours: number | null;
  is_billable: boolean;
  customer_name: string | null;
  legal_entity_id: string | null;
  finance_customer_id: string | null;
  photo_url: string | null;
};

type FinanceDocRow = {
  id: string;
  project_id: string | null;
  customer_id?: string | null;
  subject?: string | null;
  offer_number?: string;
  order_number?: string;
};

export type ProjectBrowseContext = {
  projectViewById: Record<string, ProjectFormInitial>;
  favoriteIds: string[];
  canWrite: boolean;
  canSiteLogRead: boolean;
  canSiteLogWrite: boolean;
  canSiteLogManagePlan: boolean;
  canLinkFinance: boolean;
  customers: ProjectCustomerOption[];
  offersForCreate: ProjectFinanceLinkOption[];
  ordersForCreate: ProjectFinanceLinkOption[];
  offersForEdit: ProjectFinanceLinkOption[];
  ordersForEdit: ProjectFinanceLinkOption[];
  documentMenuCapabilities: EntityDocumentMenuCapabilities;
  financeCreateOptions: FinanceDocumentCreateFormOptions;
};

export async function loadProjectBrowseContext(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
  projectList: ProjectBrowseRow[],
): Promise<ProjectBrowseContext> {
  const canWrite = await hasPermission(supabase, "projects.manage");
  const canSiteLogRead = await hasAnyPermission(supabase, [
    "projects.read",
    "projects.write",
    "projects.manage",
    "projects.sitelog.read",
    "projects.sitelog.write",
    "projects.sitelog.manage",
  ]);
  const canSiteLogWrite = await hasAnyPermission(supabase, [
    "projects.write",
    "projects.manage",
    "projects.sitelog.write",
    "projects.sitelog.manage",
  ]);
  const canSiteLogManagePlan = await hasAnyPermission(supabase, [
    "projects.manage",
    "projects.sitelog.manage",
  ]);
  const canLinkFinance = await hasAnyPermission(supabase, [
    "finance.read",
    "finance.write",
    "finance.manage",
  ]);

  const { data: favorites } = await supabase
    .from("project_favorites")
    .select("project_id")
    .eq("user_id", userId)
    .eq("tenant_id", tenantId);
  const favoriteIds = (favorites ?? []).map((f) => f.project_id as string);

  const legalEntityIds = [
    ...new Set(projectList.map((p) => p.legal_entity_id).filter(Boolean)),
  ] as string[];
  let legalEntityNameById: Record<string, string> = {};
  if (legalEntityIds.length > 0) {
    const { data: legalEntities } = await supabase
      .from("hr_core_legal_entities")
      .select("id, name")
      .in("id", legalEntityIds);
    legalEntityNameById = Object.fromEntries(
      (legalEntities ?? []).map((le) => [le.id as string, (le.name as string) ?? ""]),
    );
  }

  let offerRows: FinanceDocRow[] = [];
  let orderRows: FinanceDocRow[] = [];
  if (canLinkFinance) {
    const [offersRes, ordersRes] = await Promise.all([
      supabase
        .schema("finance")
        .from("offers")
        .select("id, offer_number, project_id, customer_id, subject")
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .schema("finance")
        .from("orders")
        .select("id, order_number, project_id, customer_id, subject")
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: false })
        .limit(200),
    ]);
    offerRows = (offersRes.data ?? []) as FinanceDocRow[];
    orderRows = (ordersRes.data ?? []) as FinanceDocRow[];
  }

  const offerByProject = new Map(
    offerRows.filter((o) => o.project_id).map((o) => [o.project_id as string, o]),
  );
  const orderByProject = new Map(
    orderRows.filter((o) => o.project_id).map((o) => [o.project_id as string, o]),
  );

  const toLinkOption = (
    id: string,
    documentNumber: string,
    customer_id: string | null,
    subject: string | null,
  ): ProjectFinanceLinkOption => ({
    id,
    label: documentNumber,
    customer_id,
    subject,
  });

  const offersForCreate: ProjectFinanceLinkOption[] = offerRows
    .filter((o) => !o.project_id)
    .map((o) =>
      toLinkOption(o.id, o.offer_number ?? o.id, o.customer_id ?? null, o.subject ?? null),
    );

  const ordersForCreate: ProjectFinanceLinkOption[] = orderRows
    .filter((o) => !o.project_id)
    .map((o) =>
      toLinkOption(o.id, o.order_number ?? o.id, o.customer_id ?? null, o.subject ?? null),
    );

  const offersForEdit: ProjectFinanceLinkOption[] = offerRows.map((o) =>
    toLinkOption(o.id, o.offer_number ?? o.id, o.customer_id ?? null, o.subject ?? null),
  );

  const ordersForEdit: ProjectFinanceLinkOption[] = orderRows.map((o) =>
    toLinkOption(o.id, o.order_number ?? o.id, o.customer_id ?? null, o.subject ?? null),
  );

  const projectIds = projectList.map((p) => p.id);
  const bookedHoursByProjectId = new Map<string, number>();
  if (projectIds.length > 0) {
    const hoursSums = await loadProjectHoursRows(supabase, { projectIds });
    for (const entry of (hoursSums ?? []) as {
      project_id: string;
      worked_hours: number;
    }[]) {
      const current = bookedHoursByProjectId.get(entry.project_id) ?? 0;
      bookedHoursByProjectId.set(
        entry.project_id,
        current + Number(entry.worked_hours),
      );
    }
  }

  const projectViewById: Record<string, ProjectFormInitial> = Object.fromEntries(
    projectList.map((p) => {
      const linkedOffer = offerByProject.get(p.id);
      const linkedOrder = orderByProject.get(p.id);
      return [
        p.id,
        {
          id: p.id,
          code: p.code,
          name: p.name,
          description: p.description,
          status: p.status ?? (p.is_active ? "ACTIVE" : "ARCHIVED"),
          is_active: p.is_active,
          start_date: p.start_date,
          end_date: p.end_date,
          actual_start_date: p.actual_start_date,
          actual_end_date: p.actual_end_date,
          budget_hours: p.budget_hours,
          booked_hours: bookedHoursByProjectId.get(p.id) ?? 0,
          is_billable: p.is_billable ?? true,
          customer_name: p.customer_name,
          finance_customer_id: p.finance_customer_id,
          legal_entity_id: p.legal_entity_id,
          legal_entity_name: p.legal_entity_id
            ? legalEntityNameById[p.legal_entity_id] ?? null
            : null,
          linked_offer_id: linkedOffer?.id ?? null,
          linked_offer_label: linkedOffer?.offer_number ?? null,
          linked_order_id: linkedOrder?.id ?? null,
          linked_order_label: linkedOrder?.order_number ?? null,
          updated_at: p.updated_at,
          photo_url: p.photo_url,
        },
      ];
    }),
  );

  let customers: ProjectCustomerOption[] = [];
  if (canLinkFinance) {
    const { data: customerRows } = await supabase
      .schema("finance")
      .from("customers")
      .select("id, name, customer_number")
      .eq("status", "active")
      .order("name");
    customers = (customerRows ?? []) as ProjectCustomerOption[];
  }

  const [documentMenuCapabilities, financeCreateOptions] = await Promise.all([
    loadEntityDocumentMenuCapabilities(supabase),
    loadFinanceDocumentCreateOptions(supabase, {
      customers: true,
      offers: true,
      orders: true,
      invoices: true,
    }),
  ]);

  return {
    projectViewById,
    favoriteIds,
    canWrite,
    canSiteLogRead,
    canSiteLogWrite,
    canSiteLogManagePlan,
    canLinkFinance,
    customers,
    offersForCreate,
    ordersForCreate,
    offersForEdit,
    ordersForEdit,
    documentMenuCapabilities,
    financeCreateOptions,
  };
}
