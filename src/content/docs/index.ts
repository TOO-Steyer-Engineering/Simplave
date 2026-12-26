/**
 * P5: Docs index – machine-readable registry for support docs.
 * Spec: p5_docs_changelog_minimum_content_and_support_search_upgrade
 */

export type DocCategory =
  | "getting_started"
  | "company_settings"
  | "daily_work"
  | "crm"
  | "projects"
  | "hr"
  | "finance"
  | "inventory"
  | "planning"
  | "documents"
  | "templates"
  | "email_integration"
  | "data_hosting_self_hosted"
  | "permissions_roles";

export interface DocEntry {
  slug: string;
  title_i18n_key: string;
  category: DocCategory;
  keywords: string[];
  route: string;
  last_updated?: string;
}

export const DOCS_INDEX: DocEntry[] = [
  {
    slug: "getting-started-setup",
    title_i18n_key: "support.docs.article.getting_started_setup",
    category: "getting_started",
    keywords: ["einrichtung", "setup", "erste schritte", "getting started", "start", "onboarding"],
    route: "/support/docs/getting-started-setup",
    last_updated: "2026-08-24",
  },
  {
    slug: "dashboard-and-navigation",
    title_i18n_key: "support.docs.article.dashboard_and_navigation",
    category: "getting_started",
    keywords: [
      "dashboard",
      "übersicht",
      "widgets",
      "favoriten",
      "sidebar",
      "navigation",
      "favorites",
    ],
    route: "/support/docs/dashboard-and-navigation",
    last_updated: "2026-08-24",
  },
  {
    slug: "settings-navigation",
    title_i18n_key: "support.docs.article.settings_navigation",
    category: "getting_started",
    keywords: [
      "einstellungen",
      "settings",
      "regionalformate",
      "nummernkreise",
      "datev",
      "funktionen",
    ],
    route: "/support/docs/settings-navigation",
    last_updated: "2026-08-24",
  },
  {
    slug: "support-tickets-and-diagnostics",
    title_i18n_key: "support.docs.article.support_tickets_diagnostics",
    category: "getting_started",
    keywords: ["ticket", "support", "diagnostik", "hilfe", "help"],
    route: "/support/docs/support-tickets-and-diagnostics",
    last_updated: "2026-08-24",
  },
  {
    slug: "company-profile-and-locations",
    title_i18n_key: "support.docs.article.company_profile_and_locations",
    category: "company_settings",
    keywords: ["unternehmen", "profil", "standorte", "adressen", "kostenstellen", "company"],
    route: "/support/docs/company-profile-and-locations",
    last_updated: "2026-08-24",
  },
  {
    slug: "company-legal-entities",
    title_i18n_key: "support.docs.article.company_legal_entities",
    category: "company_settings",
    keywords: ["rechtsträger", "legal entities", "unternehmen", "vat", "ust"],
    route: "/support/docs/company-legal-entities",
    last_updated: "2026-08-24",
  },
  {
    slug: "company-banking",
    title_i18n_key: "support.docs.article.company_banking",
    category: "company_settings",
    keywords: ["bank", "iban", "bic", "bankverbindung", "banking"],
    route: "/support/docs/company-banking",
    last_updated: "2026-08-24",
  },
  {
    slug: "company-branding",
    title_i18n_key: "support.docs.article.company_branding",
    category: "company_settings",
    keywords: ["branding", "briefpapier", "logo", "signatur", "letterhead"],
    route: "/support/docs/company-branding",
    last_updated: "2026-08-24",
  },
  {
    slug: "notes-overview",
    title_i18n_key: "support.docs.article.notes_overview",
    category: "daily_work",
    keywords: ["notizen", "notes", "ordner", "verknüpfung", "alltag"],
    route: "/support/docs/notes-overview",
    last_updated: "2026-08-24",
  },
  {
    slug: "collections-overview",
    title_i18n_key: "support.docs.article.collections_overview",
    category: "daily_work",
    keywords: [
      "sammlungen",
      "collections",
      "hub",
      "arbeitshub",
      "team",
      "verknüpfung",
      "alltag",
      "work collection",
    ],
    route: "/support/docs/collections-overview",
    last_updated: "2026-09-07",
  },
  {
    slug: "files-overview",
    title_i18n_key: "support.docs.article.files_overview",
    category: "daily_work",
    keywords: ["dateien", "files", "ablage", "vorgänge", "ocis", "teilen"],
    route: "/support/docs/files-overview",
    last_updated: "2026-08-24",
  },
  {
    slug: "office-workspace",
    title_i18n_key: "support.docs.article.office_workspace",
    category: "daily_work",
    keywords: ["office", "dokumente", "tabellen", "präsentationen", "genoffice"],
    route: "/support/docs/office-workspace",
    last_updated: "2026-08-24",
  },
  {
    slug: "mail-and-calendar",
    title_i18n_key: "support.docs.article.mail_and_calendar",
    category: "daily_work",
    keywords: ["mail", "e-mail", "kalender", "calendar", "postfach"],
    route: "/support/docs/mail-and-calendar",
    last_updated: "2026-08-24",
  },
  {
    slug: "tasks-overview",
    title_i18n_key: "support.docs.article.tasks_overview",
    category: "daily_work",
    keywords: ["aufgaben", "tasks", "zuweisung", "alltag"],
    route: "/support/docs/tasks-overview",
    last_updated: "2026-08-24",
  },
  {
    slug: "crm-overview",
    title_i18n_key: "support.docs.article.crm_overview",
    category: "crm",
    keywords: ["crm", "leads", "pipeline", "opportunities", "vertrieb"],
    route: "/support/docs/crm-overview",
    last_updated: "2026-08-24",
  },
  {
    slug: "projects-overview",
    title_i18n_key: "support.docs.article.projects_overview",
    category: "projects",
    keywords: ["projekte", "projects", "wbs", "org-chart", "berichte"],
    route: "/support/docs/projects-overview",
    last_updated: "2026-08-24",
  },
  {
    slug: "site-diary",
    title_i18n_key: "support.docs.article.site_diary",
    category: "projects",
    keywords: ["bautagebuch", "site log", "tagebuch", "baustelle"],
    route: "/support/docs/site-diary",
    last_updated: "2026-08-24",
  },
  {
    slug: "finance-overview",
    title_i18n_key: "support.docs.article.finance_overview",
    category: "finance",
    keywords: [
      "finanzen",
      "auftrag",
      "steuerung",
      "partner",
      "kunden",
      "lieferanten",
      "zahlungen",
    ],
    route: "/support/docs/finance-overview",
    last_updated: "2026-08-24",
  },
  {
    slug: "sales-documents",
    title_i18n_key: "support.docs.article.sales_documents",
    category: "finance",
    keywords: [
      "angebote",
      "aufträge",
      "rechnungen",
      "gutschriften",
      "mahnungen",
      "betreff",
      "lieferscheine",
    ],
    route: "/support/docs/sales-documents",
    last_updated: "2026-08-24",
  },
  {
    slug: "receipt-scan",
    title_i18n_key: "support.docs.article.receipt_scan",
    category: "finance",
    keywords: ["belegscan", "ocr", "ki", "beleg", "scan", "receipt"],
    route: "/support/docs/receipt-scan",
    last_updated: "2026-08-24",
  },
  {
    slug: "hr-overview",
    title_i18n_key: "support.docs.article.hr_overview",
    category: "hr",
    keywords: ["personal", "hr", "mitarbeiter", "employees", "lohn"],
    route: "/support/docs/hr-overview",
    last_updated: "2026-08-24",
  },
  {
    slug: "payroll-and-datev",
    title_i18n_key: "support.docs.article.payroll_and_datev",
    category: "hr",
    keywords: ["lohn", "payroll", "datev", "export", "perioden"],
    route: "/support/docs/payroll-and-datev",
    last_updated: "2026-08-24",
  },
  {
    slug: "finance-datev-buchungsstapel",
    title_i18n_key: "support.docs.article.finance_datev_buchungsstapel",
    category: "finance",
    keywords: [
      "datev",
      "fibu",
      "buchungsstapel",
      "extf",
      "export",
      "skr",
      "steuerkanzlei",
    ],
    route: "/support/docs/finance-datev-buchungsstapel",
    last_updated: "2026-09-07",
  },
  {
    slug: "inventory-overview",
    title_i18n_key: "support.docs.article.inventory_overview",
    category: "inventory",
    keywords: ["lager", "inventory", "bestand", "inventur", "assets"],
    route: "/support/docs/inventory-overview",
    last_updated: "2026-08-24",
  },
  {
    slug: "planning-and-self-service",
    title_i18n_key: "support.docs.article.planning_and_self_service",
    category: "planning",
    keywords: ["planung", "einsatz", "self-service", "stempeluhr", "kalender", "urlaub"],
    route: "/support/docs/planning-and-self-service",
    last_updated: "2026-08-24",
  },
  {
    slug: "documents-platform",
    title_i18n_key: "support.docs.article.documents_platform",
    category: "documents",
    keywords: ["dokumente", "documents", "plattform", "akten"],
    route: "/support/docs/documents-platform",
    last_updated: "2026-08-24",
  },
  {
    slug: "templates-overview",
    title_i18n_key: "support.docs.article.templates_overview",
    category: "templates",
    keywords: ["vorlagen", "templates", "dokumente"],
    route: "/support/docs/templates-overview",
    last_updated: "2026-08-24",
  },
  {
    slug: "templates-best-practices",
    title_i18n_key: "support.docs.article.templates_best_practices",
    category: "templates",
    keywords: ["vorlagen", "templates", "best practices", "rendering"],
    route: "/support/docs/templates-best-practices",
    last_updated: "2026-08-24",
  },
  {
    slug: "email-settings-overview",
    title_i18n_key: "support.docs.article.email_settings_overview",
    category: "email_integration",
    keywords: ["email", "mail", "smtp", "integration"],
    route: "/support/docs/email-settings-overview",
    last_updated: "2026-08-24",
  },
  {
    slug: "email-logging-bcc-and-replyto",
    title_i18n_key: "support.docs.article.email_logging_bcc_replyto",
    category: "email_integration",
    keywords: ["email", "bcc", "reply-to", "logging", "mail"],
    route: "/support/docs/email-logging-bcc-and-replyto",
    last_updated: "2026-08-24",
  },
  {
    slug: "settings-access-user-admin",
    title_i18n_key: "support.docs.article.settings_access_user_admin",
    category: "permissions_roles",
    keywords: [
      "zugriff",
      "benutzer",
      "rollen",
      "berechtigungen",
      "access",
      "user admin",
      "sperren",
      "audit",
      "protokoll",
      "rbac",
      "zuweisung",
    ],
    route: "/support/docs/settings-access-user-admin",
    last_updated: "2026-08-24",
  },
  {
    slug: "rbac-roles-and-permissions",
    title_i18n_key: "support.docs.article.rbac_roles_permissions",
    category: "permissions_roles",
    keywords: ["rollen", "rechte", "permissions", "rbac", "admin"],
    route: "/support/docs/rbac-roles-and-permissions",
    last_updated: "2026-08-24",
  },
  {
    slug: "rbac-permissions-matrix",
    title_i18n_key: "support.docs.article.rbac_permissions_matrix",
    category: "permissions_roles",
    keywords: ["rbac", "berechtigungen", "matrix", "rollen", "permissions"],
    route: "/support/docs/rbac-permissions-matrix",
    last_updated: "2026-02-25",
  },
  {
    slug: "self-hosted-basics",
    title_i18n_key: "support.docs.article.self_hosted_basics",
    category: "data_hosting_self_hosted",
    keywords: ["self-hosted", "eigene datenbank", "hosting"],
    route: "/support/docs/self-hosted-basics",
    last_updated: "2026-08-24",
  },
  {
    slug: "self-hosted-mode-and-database",
    title_i18n_key: "support.docs.article.self_hosted_mode_database",
    category: "data_hosting_self_hosted",
    keywords: ["self-hosted", "datenbank", "database", "hosting"],
    route: "/support/docs/self-hosted-mode-and-database",
    last_updated: "2026-08-24",
  },
];

export const DOCS_MINIMUM_COUNT = 8;

export function getDocsByCategory(): Map<DocCategory, DocEntry[]> {
  const map = new Map<DocCategory, DocEntry[]>();
  for (const entry of DOCS_INDEX) {
    const list = map.get(entry.category) ?? [];
    list.push(entry);
    map.set(entry.category, list);
  }
  return map;
}

export function getDocBySlug(slug: string): DocEntry | undefined {
  return DOCS_INDEX.find((e) => e.slug === slug);
}

export function searchDocsIndex(query: string): DocEntry[] {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  const tokens = q.split(/\s+/).filter(Boolean);
  return DOCS_INDEX.filter((entry) =>
    tokens.some(
      (t) =>
        entry.keywords.some((kw) => kw.includes(t) || t.includes(kw)) ||
        entry.slug.includes(t)
    )
  );
}
