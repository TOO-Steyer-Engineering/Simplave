import type { FinanceCustomerOption } from "@/lib/finance/finance-steering";

export type FinanceSteeringProjectOption = {
  id: string;
  name: string | null;
  customerId: string | null;
  startDate: string | null;
  endDate: string | null;
};

export type FinanceSteeringDateBounds = {
  min: string | null;
  max: string | null;
};

export type FinanceSteeringInvoiceProjectLink = {
  projectId: string;
  customerId: string;
};

type ProjectRowInput = {
  id: string;
  name: string | null;
  customer_name?: string | null;
  start_date?: string | null;
  end_date?: string | null;
};

/** Baut Projekt-Optionen inkl. Kunden-Zuordnung aus Rechnungen und customer_name. */
export function buildFinanceSteeringProjectOptions(
  projectRows: ProjectRowInput[],
  customers: FinanceCustomerOption[],
  invoiceLinks: FinanceSteeringInvoiceProjectLink[]
): FinanceSteeringProjectOption[] {
  const customerIdsByProject = new Map<string, Set<string>>();
  for (const link of invoiceLinks) {
    const set = customerIdsByProject.get(link.projectId) ?? new Set<string>();
    set.add(link.customerId);
    customerIdsByProject.set(link.projectId, set);
  }

  const customerIdByName = new Map<string, string>();
  for (const c of customers) {
    const key = c.name?.trim().toLowerCase();
    if (key) customerIdByName.set(key, c.id);
  }

  return projectRows.map((row) => {
    const invoiceCustomerIds = customerIdsByProject.get(row.id);
    let customerId: string | null = null;
    if (invoiceCustomerIds && invoiceCustomerIds.size > 0) {
      customerId = [...invoiceCustomerIds].sort()[0] ?? null;
    } else {
      const nameKey = row.customer_name?.trim().toLowerCase();
      customerId = nameKey ? (customerIdByName.get(nameKey) ?? null) : null;
    }
    return {
      id: row.id,
      name: row.name,
      customerId,
      startDate: row.start_date ?? null,
      endDate: row.end_date ?? null,
    };
  });
}

export function filterFinanceSteeringProjectsForCustomer(
  projects: FinanceSteeringProjectOption[],
  customerId: string | undefined
): FinanceSteeringProjectOption[] {
  if (!customerId) return projects;
  return projects.filter((p) => p.customerId === customerId);
}

export function resolveFinanceSteeringDateBounds(
  projects: FinanceSteeringProjectOption[],
  customerId: string | undefined,
  projectId: string | undefined
): FinanceSteeringDateBounds | null {
  let pool = projects;
  if (projectId) {
    pool = projects.filter((p) => p.id === projectId);
  } else if (customerId) {
    pool = projects.filter((p) => p.customerId === customerId);
  } else {
    return null;
  }
  if (pool.length === 0) return null;

  let min: string | null = null;
  let max: string | null = null;
  for (const p of pool) {
    if (p.startDate && (!min || p.startDate < min)) min = p.startDate;
    if (p.endDate && (!max || p.endDate > max)) max = p.endDate;
  }
  if (!min && !max) return null;
  return { min, max };
}

export function clampFinanceSteeringDateRange(
  dateFrom: string,
  dateTo: string,
  bounds: FinanceSteeringDateBounds | null
): { dateFrom: string; dateTo: string } {
  if (!bounds) return { dateFrom, dateTo };
  let from = dateFrom;
  let to = dateTo;
  if (bounds.min && from < bounds.min) from = bounds.min;
  if (bounds.max && to > bounds.max) to = bounds.max;
  if (bounds.min && to < bounds.min) to = bounds.min;
  if (bounds.max && from > bounds.max) from = bounds.max;
  if (from > to) {
    from = bounds.min ?? from;
    to = bounds.max ?? to;
    if (from > to) to = from;
  }
  return { dateFrom: from, dateTo: to };
}

export function applyFinanceSteeringScopeSelection(
  draft: {
    customer?: string;
    project?: string;
    dateFrom: string;
    dateTo: string;
    preset: string;
  },
  projects: FinanceSteeringProjectOption[],
  patch: { customer?: string; project?: string }
): typeof draft {
  let customer = patch.customer !== undefined ? patch.customer : draft.customer;
  let project = patch.project !== undefined ? patch.project : draft.project;

  if (patch.project !== undefined && project) {
    const selected = projects.find((p) => p.id === project);
    if (selected?.customerId) {
      customer = selected.customerId;
    }
  }

  if (customer) {
    const allowed = filterFinanceSteeringProjectsForCustomer(projects, customer);
    if (project && !allowed.some((p) => p.id === project)) {
      project = undefined;
    }
  }

  const bounds = resolveFinanceSteeringDateBounds(projects, customer, project);
  const clamped = clampFinanceSteeringDateRange(draft.dateFrom, draft.dateTo, bounds);

  return {
    ...draft,
    customer,
    project,
    dateFrom: clamped.dateFrom,
    dateTo: clamped.dateTo,
    preset: "custom",
  };
}
