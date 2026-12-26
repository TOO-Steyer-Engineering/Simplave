export const GLOBAL_SEARCH_MIN_QUERY_LENGTH = 2;
export const GLOBAL_SEARCH_DEBOUNCE_MS = 250;
export const GLOBAL_SEARCH_LIMIT_PER_KIND = 8;

export const GLOBAL_SEARCH_KIND_ORDER = [
  "project",
  "task",
  "wiki_note",
  "file",
  "lead",
  "opportunity",
  "offer",
  "order",
  "invoice",
  "credit_note",
  "delivery_note",
  "customer",
  "vendor",
  "contact",
  "employee",
  "article",
  "asset",
  "collection",
  "site_log",
  "user",
  "template",
  "workflow",
  "cost_center",
  "location",
  "legal_entity",
  "bank_account",
  "sequence",
] as const;

export type GlobalSearchEntityKind = (typeof GLOBAL_SEARCH_KIND_ORDER)[number];

export type GlobalSearchPermissionFlags = {
  projects: boolean;
  finance: boolean;
  crm: boolean;
  tasks: boolean;
  inventory: boolean;
  hr: boolean;
  collections: boolean;
  company: boolean;
  settingsAccess: boolean;
  templates: boolean;
  workflows: boolean;
  sequences: boolean;
  files: boolean;
  notes: boolean;
};

export type GlobalSearchHit = {
  entityId: string;
  title: string;
  subtitle: string | null;
  href: string;
};

export type GlobalSearchGroup = {
  kind: GlobalSearchEntityKind;
  items: GlobalSearchHit[];
};

const KIND_LIST_HREF: Record<GlobalSearchEntityKind, string> = {
  project: "/dashboard/projects/list",
  task: "/dashboard/tasks",
  wiki_note: "/dashboard/notes",
  file: "/dashboard/files",
  lead: "/dashboard/crm/leads",
  opportunity: "/dashboard/crm/opportunities",
  offer: "/dashboard/finance/finance-core-offers",
  order: "/dashboard/finance/finance-core-orders",
  invoice: "/dashboard/finance/finance-core-invoices",
  credit_note: "/dashboard/finance/finance-core-credit-notes",
  delivery_note: "/dashboard/finance/finance-core-delivery-notes",
  customer: "/dashboard/finance/customers",
  vendor: "/dashboard/finance/finance-core-vendors",
  contact: "/dashboard/finance/contacts",
  employee: "/dashboard/hr/hr-core-employees",
  article: "/dashboard/inventory/articles",
  asset: "/dashboard/inventory/assets",
  collection: "/dashboard/collections",
  site_log: "/dashboard/projects/site-logs",
  user: "/settings/access",
  template: "/settings/templates/library",
  workflow: "/settings/integrations/automations",
  cost_center: "/company/cost-centers",
  location: "/company/locations",
  legal_entity: "/company/legal-entities",
  bank_account: "/company/banking",
  sequence: "/settings/modules/sequences",
};

const KIND_PERMISSION_FLAG: Record<GlobalSearchEntityKind, keyof GlobalSearchPermissionFlags> = {
  project: "projects",
  task: "tasks",
  wiki_note: "notes",
  file: "files",
  lead: "crm",
  opportunity: "crm",
  offer: "finance",
  order: "finance",
  invoice: "finance",
  credit_note: "finance",
  delivery_note: "finance",
  customer: "finance",
  vendor: "finance",
  contact: "finance",
  employee: "hr",
  article: "inventory",
  asset: "inventory",
  collection: "collections",
  site_log: "projects",
  user: "settingsAccess",
  template: "templates",
  workflow: "workflows",
  cost_center: "company",
  location: "company",
  legal_entity: "company",
  bank_account: "company",
  sequence: "sequences",
};

export function normalizeGlobalSearchQuery(raw: string): string {
  return raw.trim();
}

export function isGlobalSearchQueryReady(q: string): boolean {
  return normalizeGlobalSearchQuery(q).length >= GLOBAL_SEARCH_MIN_QUERY_LENGTH;
}

const KIND_SET = new Set<string>(GLOBAL_SEARCH_KIND_ORDER);

export function parseGlobalSearchKindsParam(
  raw: string | null,
): GlobalSearchEntityKind[] | undefined {
  if (!raw) return undefined;
  const kinds = raw
    .split(",")
    .map((k) => k.trim())
    .filter((k): k is GlobalSearchEntityKind => KIND_SET.has(k));
  return kinds.length > 0 ? kinds : undefined;
}

export function kindsForPermissions(
  perms: GlobalSearchPermissionFlags,
  opts?: { projectScoped?: boolean },
): GlobalSearchEntityKind[] {
  return GLOBAL_SEARCH_KIND_ORDER.filter((kind) => {
    if ((kind === "file" || kind === "wiki_note") && opts?.projectScoped !== true) {
      return false;
    }
    return perms[KIND_PERMISSION_FLAG[kind]];
  });
}

export function listHrefForKind(kind: GlobalSearchEntityKind): string {
  return KIND_LIST_HREF[kind];
}

export function orderKindsForChipBar(
  kinds: readonly GlobalSearchEntityKind[],
  active: GlobalSearchEntityKind | null,
): GlobalSearchEntityKind[] {
  if (!active || !kinds.includes(active)) {
    return GLOBAL_SEARCH_KIND_ORDER.filter((kind) => kinds.includes(kind));
  }
  const rest = GLOBAL_SEARCH_KIND_ORDER.filter((kind) => kinds.includes(kind) && kind !== active);
  return [active, ...rest];
}

export function groupGlobalSearchRows(
  rows: Array<{
    entity_kind: string;
    entity_id: string;
    title: string;
    subtitle: string | null;
    href: string;
  }>,
  allowed: readonly GlobalSearchEntityKind[],
): GlobalSearchGroup[] {
  const allowedSet = new Set(allowed);
  const buckets = new Map<GlobalSearchEntityKind, GlobalSearchHit[]>();
  for (const kind of GLOBAL_SEARCH_KIND_ORDER) {
    if (allowedSet.has(kind)) buckets.set(kind, []);
  }
  for (const row of rows) {
    if (!allowedSet.has(row.entity_kind as GlobalSearchEntityKind)) continue;
    const kind = row.entity_kind as GlobalSearchEntityKind;
    const list = buckets.get(kind);
    if (!list || list.length >= GLOBAL_SEARCH_LIMIT_PER_KIND) continue;
    list.push({
      entityId: row.entity_id,
      title: row.title,
      subtitle: row.subtitle,
      href: row.href,
    });
  }
  return GLOBAL_SEARCH_KIND_ORDER.filter((k) => (buckets.get(k)?.length ?? 0) > 0).map((kind) => ({
    kind,
    items: buckets.get(kind)!,
  }));
}
