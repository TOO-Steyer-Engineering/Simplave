import type { AreaCreateKey } from "@/lib/shell/area-create-types";

function normalizePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.replace(/\/+$/, "");
  }
  return pathname;
}

/** Längste Präfixe zuerst (Partner/Vertrieb vor generischem Finanzen). */
const AREA_PREFIXES: readonly { prefix: string; key: AreaCreateKey }[] = [
  { prefix: "/dashboard/inventory", key: "lager" },
  { prefix: "/dashboard/tasks", key: "aufgaben" },
  { prefix: "/dashboard/crm", key: "vertrieb" },
  { prefix: "/dashboard/collections", key: "collections" },
  { prefix: "/dashboard/finance/partners", key: "partner" },
  { prefix: "/dashboard/finance/customers", key: "partner" },
  { prefix: "/dashboard/finance/vendors", key: "partner" },
  { prefix: "/dashboard/finance/finance-core-vendors", key: "partner" },
  { prefix: "/dashboard/finance/contacts", key: "partner" },
  { prefix: "/dashboard/finance/sales", key: "vertrieb" },
  { prefix: "/dashboard/finance/finance-core-offers", key: "vertrieb" },
  { prefix: "/dashboard/finance/finance-core-orders", key: "vertrieb" },
  { prefix: "/dashboard/finance/finance-core-delivery-notes", key: "vertrieb" },
  { prefix: "/dashboard/finance/finance-core-invoices", key: "vertrieb" },
  { prefix: "/dashboard/finance/finance-core-credit-notes", key: "vertrieb" },
  { prefix: "/dashboard/finance/finance-core-dunning", key: "vertrieb" },
  { prefix: "/dashboard/finance/open-items", key: "vertrieb" },
  { prefix: "/dashboard/finance", key: "finanzen" },
  { prefix: "/dashboard/hr", key: "personal" },
  { prefix: "/dashboard/projects", key: "projekte" },
  { prefix: "/dashboard/notes", key: "wiki" },
  { prefix: "/dashboard/files", key: "dateien" },
  { prefix: "/dashboard/office", key: "dateien" },
  { prefix: "/dashboard/mail/calendar", key: "kalender" },
  { prefix: "/dashboard/mail", key: "mail" },
  { prefix: "/dashboard/planning", key: "kalender" },
  { prefix: "/dashboard/org", key: "org" },
  { prefix: "/company", key: "company" },
];

export function resolveAreaKey(pathname: string): AreaCreateKey | null {
  const path = normalizePathname(pathname);
  for (const { prefix, key } of AREA_PREFIXES) {
    if (path === prefix || path.startsWith(`${prefix}/`)) {
      return key;
    }
  }
  return null;
}
