/**
 * Centralized route paths – canonical URLs without trailing slash.
 * Use in <Link href>, redirect(), router.push/replace, fetch().
 * Never include trailing slashes (except root "/").
 */
export const Routes = {
  dashboard: "/dashboard",
  /** Handy: eine Seite für die Baustelle (Stempeln, Tagebuch, Unterlagen, Wiki). */
  site: "/dashboard/site",
  /** Tagesband-Start; `/heute` bleibt Alias. */
  heute: "/today",
  /** Globale Dokumentenplattform (Foundations Phase 1) */
  documentsPlatform: {
    root: "/dashboard/documents",
    document: (id: string) => `/dashboard/documents/${id}`,
  },
  /** Notizen-Modul (Stufe 1) */
  notes: {
    root: "/dashboard/notes",
    note: (id: string) => `/dashboard/notes?note=${id}`,
    folder: (id: string) => `/dashboard/notes?folder=${id}`,
  },
  /** Dateiablage auf Basis von oCIS */
  files: {
    root: "/dashboard/files",
  },
  /** Team-Sammlungen (Stufe 1) */
  collections: {
    root: "/dashboard/collections",
    collection: (id: string) => `/dashboard/collections/${id}`,
  },
  /** Systemweites Office-Workspace (GenOffice-Editoren, EasyERP-Hülle und -Branding) */
  office: {
    root: "/dashboard/office",
  },
  manager: "/dashboard/manager",

  tasks: {
    root: "/dashboard/tasks",
    task: (id: string) => `/dashboard/tasks?task=${id}`,
  },

  selfService: {
    root: "/dashboard/self-service",
    leave: "/dashboard/self-service/leave",
    qualifications: "/dashboard/self-service/qualifications",
    timetracking: "/dashboard/self-service/timetracking",
    assets: "/dashboard/self-service/assets",
  },

  planning: {
    root: "/dashboard/planning",
    calendar: "/dashboard/planning/calendar",
    my: "/dashboard/planning/my",
    person: "/dashboard/planning/calendar/person",
  },

  hr: {
    root: "/dashboard/hr",
    employees: "/dashboard/hr/hr-core-employees",
    notifications: "/dashboard/hr/notifications",
    employee: (id: string) =>
      `/dashboard/hr/hr-core-employees?employee=${encodeURIComponent(id)}`,
    employeesNew: "/dashboard/hr/hr-core-employees/new",
    employeesImport: "/dashboard/hr/hr-core-employees/import",
    employeesLegacy: "/dashboard/hr/employees",
    employeeLegacy: (id: string) => `/dashboard/hr/employees/${id}`,
    payroll: "/dashboard/hr/hr-core-payroll",
    payrollPeriods: "/dashboard/hr/hr-core-payroll/periods",
    payrollMonthlyData: "/dashboard/hr/hr-core-payroll/monthly-data",
    payrollAllowances: "/dashboard/hr/hr-core-payroll/allowances",
    payrollDatev: "/dashboard/hr/hr-core-payroll/datev",
    payrollExport: "/dashboard/hr/hr-core-payroll/export",
    reports: "/dashboard/hr/hr-core-reports",
    audit: "/dashboard/hr/hr-core-audit",
    roleAssign: "/dashboard/hr/hr-core-role-assign",
    hrPlusRoleAssign: "/dashboard/hr/role-assign",
    contractTypes: "/dashboard/hr/hr-core-contract-types",
    projects: "/dashboard/hr/hr-core-projects",
    capabilities: "/dashboard/hr/hr-plus-capabilities",
    onboarding: "/dashboard/hr/hr-plus-onboarding",
    onboardingChecklist: (id: string) => `/dashboard/hr/hr-plus-onboarding/${id}`,
    onboardingTemplates: "/dashboard/hr/hr-plus-onboarding/templates",
    onboardingTemplate: (id: string) => `/dashboard/hr/hr-plus-onboarding/templates/${id}`,
    recruiting: "/dashboard/hr/hr-plus-recruiting",
    recruitingCandidate: (id: string) => `/dashboard/hr/hr-plus-recruiting/${id}`,
    recruitingNew: "/dashboard/hr/hr-plus-recruiting/new",
    qualifications: "/dashboard/hr/hr-plus-qualifications",
    qualificationsImport: "/dashboard/hr/hr-plus-qualifications/import",
    training: "/dashboard/hr/hr-plus-training",
    reporting: "/dashboard/hr/hr-plus-reporting",
    clothing: "/dashboard/hr/hr-plus-clothing-inventory",
    timetracking: "/dashboard/hr/hr-plus-timetracking",
    tariffs: "/dashboard/hr/hr-plus-tariffs",
    reminders: "/dashboard/hr/hr-core-reminders",
    documents: "/dashboard/hr/hr-core-documents",
  },

  finance: {
    root: "/dashboard/finance",
    /** A2 — Single-View-Steuerung / Finanz-Desktop One-Pager */
    steering: "/dashboard/finance/steering",
    /** CSV-Export Bestandsvergleich (Abschnitt Bestand) */
    steeringStockExportCsv: "/dashboard/finance/steering/stock/export.csv",
    partners: "/dashboard/finance/partners",
    sales: "/dashboard/finance/sales",
    documents: "/dashboard/finance/documents",
    control: "/dashboard/finance/control",
    customers: "/dashboard/finance/customers",
    customer: (id: string) => `/dashboard/finance/customers/${id}`,
    /** Kontaktbuch — Ansprechpartner zu Kunden und Lieferanten */
    contacts: "/dashboard/finance/contacts",
    contact: (partyType: "customer" | "vendor" | "free", id: string) =>
      `/dashboard/finance/contacts/${partyType}/${id}`,
    vendors: "/dashboard/finance/finance-core-vendors",
    vendor: (id: string) => `/dashboard/finance/finance-core-vendors/${id}`,
    vendorsNew: "/dashboard/finance/finance-core-vendors/new",
    purchaseOrders: "/dashboard/finance/finance-core-purchase-orders",
    purchaseOrder: (id: string) => `/dashboard/finance/finance-core-purchase-orders/${id}`,
    purchaseOrdersNew: "/dashboard/finance/finance-core-purchase-orders/new",
    offers: "/dashboard/finance/finance-core-offers",
    offersNew: "/dashboard/finance/finance-core-offers/new",
    orders: "/dashboard/finance/finance-core-orders",
    ordersNew: "/dashboard/finance/finance-core-orders/new",
    invoices: "/dashboard/finance/invoices",
    invoice: (id: string) => `/dashboard/finance/invoices/${id}`,
    invoicesCore: "/dashboard/finance/finance-core-invoices",
    invoicesCoreNew: "/dashboard/finance/finance-core-invoices/new",
    creditNotes: "/dashboard/finance/finance-core-credit-notes",
    dunning: "/dashboard/finance/finance-core-dunning",
    dunningNew: "/dashboard/finance/finance-core-dunning/new",
    deliveryNotes: "/dashboard/finance/finance-core-delivery-notes",
    sequences: "/settings/modules/finance/sequences",
    sequencesNew: "/settings/modules/finance/sequences/new",
    sequenceEdit: (id: string) => `/settings/modules/finance/sequences/${id}/edit`,
    audit: "/dashboard/finance/finance-core-audit",
    tax: "/dashboard/finance/finance-plus-tax",
    taxNew: "/dashboard/finance/finance-plus-tax/new",
    templates: "/dashboard/finance/finance-plus-templates",
    templatesNew: "/dashboard/finance/finance-plus-templates/new",
    customFields: "/dashboard/finance/finance-plus-custom-fields",
    customFieldsNew: "/dashboard/finance/finance-plus-custom-fields/new",
    outbound: "/dashboard/finance/finance-plus-outbound",
    proformaInvoices: "/dashboard/finance/finance-core-proforma-invoices",
    receipts: "/dashboard/finance/finance-core-receipts",
    receiptScan: "/dashboard/finance/belegscan",
    expenseReceipts: "/dashboard/finance/finance-core-expense-receipts",
    paymentConfirmations: "/dashboard/finance/finance-core-payment-confirmations",
    vendorPaymentRuns: "/dashboard/finance/finance-core-vendor-payment-runs",
    vendorPaymentRun: (id: string) => `/dashboard/finance/finance-core-vendor-payment-runs/${id}`,
    /** Post-Closure 03b: dokumentierter Alias; leitet per Server-Redirect auf `vendorPaymentRuns` / `vendorPaymentRun` um. */
    vendorPaymentRunsAlias: "/dashboard/finance/vendor-payment-runs",
    vendorPaymentRunAlias: (id: string) => `/dashboard/finance/vendor-payment-runs/${id}`,
    vendorPaymentReporting: "/dashboard/finance/finance-core-vendor-payment-reporting",
    documentRegistry: "/dashboard/finance/document-registry",
    payments: "/dashboard/finance/payments",
    openItems: "/dashboard/finance/open-items",
    accountsPayable: "/dashboard/finance/finance-core-accounts-payable",
    accountsPayableNew: "/dashboard/finance/finance-core-accounts-payable/new",
    accountsPayableDetail: (id: string) => `/dashboard/finance/finance-core-accounts-payable/${id}`,
    apLiabilitiesSteering: "/dashboard/finance/ap-liabilities-steering",
    receivablesReporting: "/dashboard/finance/receivables-reporting",
    receivablesAnalytics: "/dashboard/finance/finance-plus-receivables-analytics",
    /** Post-Closure 11a: Kurzpfad gemäß XRM-11A-01; leitet auf `receivablesAnalytics` (Plus-Seite) um. */
    receivablesAnalyticsAlias: "/dashboard/finance/receivables-analytics",
    /** FPBF1: Kanonische monetäre Plan-/Budget-Zeilen (Foundation, kein Budget-vs-Ist). */
    planBudget: "/dashboard/finance/plan-budget",
    /** FBAS1: Budget vs. Actual (Plan FPBF1 vs. Rechnungs-Ist) */
    budgetVsActual: "/dashboard/finance/budget-vs-actual",
    /** FCMB1: getrennte Ist-Familien nebeneinander (kein gemischtes Gesamt-Ist) */
    actualFamiliesComparison: "/dashboard/finance/actual-families-comparison",
    /** FEPR1: Employee payment-run visibility foundation (readiness + source audit; not vendor/AR truth) */
    employeePaymentRunVisibility: "/dashboard/finance/employee-payment-run-visibility",
    /** FEPR3: Minimal operational workflow (list/detail/create/transitions) on FEPR2 canonical tables */
    employeePaymentRuns: "/dashboard/finance/employee-payment-runs",
    employeePaymentRunsNew: "/dashboard/finance/employee-payment-runs/new",
    employeePaymentRun: (id: string) => `/dashboard/finance/employee-payment-runs/${id}`,
    /** DATEV FiBu Buchungsstapel (EXTF) Export */
    datevExport: "/dashboard/finance/datev-export",
  },

  projects: {
    root: "/dashboard/projects",
    list: "/dashboard/projects/list",
    favorites: "/dashboard/projects/favorites",
    recent: "/dashboard/projects/recent",
    siteLogs: "/dashboard/projects/site-logs",
    members: "/dashboard/projects/members",
    reports: "/dashboard/projects/reports",
    reportsStatus: "/dashboard/projects/reports/status",
    reportsMilestones: "/dashboard/projects/reports/milestones",
    reportsBudgetVsIst: "/dashboard/projects/reports/budget-vs-ist",
    reportsKpi: "/dashboard/projects/reports/kpi-cockpit",
    reportsHeatmaps: "/dashboard/projects/reports/heatmaps",
    reportsSnapshots: "/dashboard/projects/reports/snapshots",
    portfolio: "/dashboard/projects/portfolio",
    portfolioOverview: "/dashboard/projects/portfolio/uebersicht",
    portfolioStageGates: "/dashboard/projects/portfolio/stage-gates",
    portfolioDependencies: "/dashboard/projects/portfolio/abhaengigkeiten",
    compliance: "/dashboard/projects/compliance",
    complianceA1: "/dashboard/projects/compliance/a1",
    complianceVisa: "/dashboard/projects/compliance/visa",
    complianceAssignments: "/dashboard/projects/compliance/assignments",
    project: (id: string) => `/dashboard/projects/${id}`,
    projectPlan: (id: string) => `/dashboard/projects/${id}/plan`,
    projectPlanScope: (id: string) => `/dashboard/projects/${id}/plan/scope`,
    projectPlanMilestones: (id: string) => `/dashboard/projects/${id}/plan/meilensteine`,
    projectPlanStakeholder: (id: string) => `/dashboard/projects/${id}/plan/stakeholder`,
    projectPlanGantt: (id: string) => `/dashboard/projects/${id}/plan/gantt`,
    projectPlanForecast: (id: string) => `/dashboard/projects/${id}/plan/forecast`,
    projectWork: (id: string) => `/dashboard/projects/${id}/work`,
    projectWorkWbs: (id: string) => `/dashboard/projects/${id}/work/arbeitspakete`,
    projectWorkTasks: (id: string) => `/dashboard/projects/${id}/work/aufgaben`,
    projectWorkAcceptance: (id: string) => `/dashboard/projects/${id}/work/abnahmen`,
    projectChangeRisk: (id: string) => `/dashboard/projects/${id}/change-risk`,
    projectChangeRiskChanges: (id: string) => `/dashboard/projects/${id}/change-risk/changes`,
    projectChangeRiskRisks: (id: string) => `/dashboard/projects/${id}/change-risk/risiken`,
    projectChangeRiskEscalations: (id: string) => `/dashboard/projects/${id}/change-risk/eskalationen`,
    projectChangeRiskHeatmap: (id: string) => `/dashboard/projects/${id}/change-risk/heatmap`,
    projectChangeRiskWorkflows: (id: string) => `/dashboard/projects/${id}/change-risk/workflows`,
    projectCommercials: (id: string) => `/dashboard/projects/${id}/commercials`,
    projectCommercialsSubcontracts: (id: string) => `/dashboard/projects/${id}/commercials/subcontracts`,
    projectCommercialsBillingTriggers: (id: string) => `/dashboard/projects/${id}/commercials/billing-triggers`,
    projectCommercialsBudget: (id: string) => `/dashboard/projects/${id}/commercials/budget-forecast`,
    projectCommercialsInvoices: (id: string) => `/dashboard/projects/${id}/commercials/rechnungsvorschlaege`,
    projectDocs: (id: string) => `/dashboard/projects/${id}/docs`,
    projectDocsRegister: (id: string) => `/dashboard/projects/${id}/docs/register`,
    projectDocsCategories: (id: string) => `/dashboard/projects/${id}/docs/kategorien`,
    projectDocsVersions: (id: string) => `/dashboard/projects/${id}/docs/versionen`,
    projectDocsRequired: (id: string) => `/dashboard/projects/${id}/docs/pflichtdokumente`,
    projectDocsApprovals: (id: string) => `/dashboard/projects/${id}/docs/freigaben`,
    projectMembers: (id: string) => `/dashboard/projects/${id}/members`,
    projectPlus: (id: string) => `/dashboard/projects/${id}/plus`,
    projectReports: (id: string) => `/dashboard/projects/${id}/reports`,
    exportCsv: "/dashboard/projects/export.csv",
  },

  inventory: {
    root: "/dashboard/inventory",
    articles: "/dashboard/inventory/articles",
    stock: "/dashboard/inventory/stock",
    movements: "/dashboard/inventory/movements",
    transfers: "/dashboard/inventory/transfers",
    reservations: "/dashboard/inventory/reservations",
    counts: "/dashboard/inventory/counts",
    assets: "/dashboard/inventory/assets",
  },

  crm: {
    root: "/dashboard/crm",
    dashboard: "/dashboard/crm",
    pipeline: "/dashboard/crm/pipeline",
    leads: "/dashboard/crm/leads",
    leadsNew: "/dashboard/crm/leads/new",
    lead: (id: string) => `/dashboard/crm/leads/${id}`,
    opportunities: "/dashboard/crm/opportunities",
    opportunity: (id: string) => `/dashboard/crm/opportunities/${id}`,
    customers: "/dashboard/crm/customers",
    customer: (id: string) => `/dashboard/crm/customers/${id}`,
  },

  mail: {
    root: "/dashboard/mail",
    calendar: "/dashboard/mail/calendar",
    event: (id: string) => `/dashboard/mail/calendar?event=${id}`,
    settings: "/dashboard/mail/settings",
    settingsCleanup: "/dashboard/mail/settings#cleanup",
    signature: "/dashboard/mail/signature",
  },

  org: {
    root: "/dashboard/org",
    chart: "/dashboard/org/chart",
  },

  company: {
    overview: "/company/overview",
    profile: "/company/profile",
    legalEntities: "/company/legal-entities",
    addresses: "/company/addresses",
    locations: "/company/locations",
    costCenters: "/company/cost-centers",
    banking: "/company/banking",
    taxes: "/company/taxes",
    branding: "/company/branding",
  },

  settings: {
    overview: "/settings/overview",
    company: {
      overview: "/settings/company/overview",
      profile: "/settings/company/profile",
      legalEntities: "/settings/company/legal-entities",
      addresses: "/settings/company/addresses",
      locations: "/settings/company/locations",
      bankAccounts: "/settings/company/bank-accounts",
      taxIds: "/settings/company/tax-ids",
      branding: "/settings/company/branding",
      tenants: "/settings/company/tenants",
    },
    app: {
      locale: "/settings/app/locale",
      currency: "/settings/app/currency",
      design: "/settings/app/design",
      mailSignature: "/settings/app/mail-signature",
      notifications: "/settings/app/notifications",
      security: "/settings/app/security",
    },
    modules: {
      sequences: "/settings/modules/sequences",
      hr: {
        sequences: "/settings/modules/hr/sequences",
        sequencesNew: "/settings/modules/hr/sequences/new",
        sequenceEdit: (id: string) => `/settings/modules/hr/sequences/${id}/edit`,
        datev: "/settings/modules/hr/datev",
        masterData: "/settings/modules/hr/master-data",
        contractTypes: "/settings/modules/hr/contract-types",
      },
      finance: {
        sequences: "/settings/modules/finance/sequences",
        sequencesNew: "/settings/modules/finance/sequences/new",
        /** Create form for one finance document sequence type (type is not shown on the form). */
        sequenceNewForType: (type: string) =>
          `/settings/modules/finance/sequences/new/${encodeURIComponent(type)}`,
        sequenceEdit: (id: string) => `/settings/modules/finance/sequences/${id}/edit`,
        invoicing: "/settings/modules/finance/invoicing",
        /** Umsatzsteuer je Land: Profile, Sätze, Kleinunternehmer */
        taxes: "/settings/modules/finance/taxes",
        paymentTerms: "/settings/modules/finance/payment-terms",
        /** Betreff und Text für Belegmails (Angebot, Auftragsbestätigung, Rechnung, Mahnung) */
        mailTexts: "/settings/modules/finance/mail-texts",
        /** Vorlagen für Einleitung und Schlusstext von Angeboten, Bestellungen, Rechnungen */
        documentTexts: "/settings/modules/finance/document-texts",
        /** core.sites ↔ public.locations für Finanz-Standortkontext (Angebote / Nummernkreise) */
        sites: "/settings/modules/finance/sites",
        /** DATEV FiBu-Verbindung (Berater-/Mandantennummer, SKR) */
        datev: "/settings/modules/finance/datev",
        /** Steuer-ID-Profile + Party-Zusatzfelder (Kunde/Lieferant, Core) */
        partyFields: "/settings/modules/finance/party-fields",
      },
      projects: {
        sequences: "/settings/modules/projects/sequences",
        sequencesNew: "/settings/modules/projects/sequences/new",
        sequenceEdit: (id: string) => `/settings/modules/projects/sequences/${id}/edit`,
        workflows: "/settings/modules/projects/workflows",
        riskCatalog: "/settings/modules/projects/risk-catalog",
        docsCategories: "/settings/modules/projects/docs-categories",
      },
      planning: {
        calendar: "/settings/modules/planning/calendar",
      },
      /** Aufgaben — Zuweisungsrichtlinie */
      tasks: "/settings/modules/tasks",
      /** Dokumentenmodul — Tenant-Grundkonfiguration (Phase 1) */
      documents: "/settings/modules/documents",
      /** Dateiablage — Modulschalter des Mandanten */
      files: "/settings/modules/files",
    },
    integrations: {
      email: "/settings/integrations/email",
      importExport: "/settings/integrations/import-export",
      api: "/settings/integrations/api",
      claude: "/settings/integrations/claude",
      automations: "/settings/integrations/automations",
      automationsRuns: "/settings/integrations/automations/runs",
      automationsExpert: "/settings/integrations/automations/expert",
    },
    email: "/settings/email",
    templates: "/settings/templates",
    templatesLibrary: "/settings/templates/library",
    templatesLibraryNew: "/settings/templates/library/new",
    templatesLibraryTemplate: (id: string) => `/settings/templates/library/${id}`,
    templatesVariables: "/settings/templates/variables",
    templatesRendering: "/settings/templates/rendering",
    templatesPrintCheck: "/settings/templates/print-check",
    setupWizard: "/settings/setup-wizard",
    access: "/settings/access",
    accessRoles: "/settings/access/roles",
    accessTaskAssignment: "/settings/access/task-assignment",
    accessPasswordRequests: "/settings/access/password-requests",
    dataHosting: {
      mode: "/settings/data-hosting/mode",
      database: "/settings/data-hosting/database",
      ai: "/settings/data-hosting/ai",
      status: "/settings/data-hosting/status",
      installation: "/settings/data-hosting/installation",
      backups: "/settings/data-hosting/backups",
      mail: "/settings/data-hosting/mail",
    },
    plus: {
      overview: "/settings/plus/overview",
      marketplace: "/settings/plus/marketplace",
      checkout: "/settings/plus/checkout",
      addon: (id: string) => `/settings/plus/addons/${id}`,
      licenses: "/settings/plus/licenses",
      access: "/settings/plus/access",
      dev: "/settings/plus/dev",
      downgradeExport: "/settings/plus/downgrade-export",
    },
  },

  support: {
    overview: "/support/overview",
    docs: "/support/docs",
    doc: (slug: string) => `/support/docs/${slug}`,
    tickets: "/support/tickets",
    ticket: (id: string) => `/support/tickets/${id}`,
    ticketNew: "/support/tickets?create=1",
    changelog: "/support/changelog",
  },

  auth: {
    login: "/auth/login",
    loginWithError: (error: string) => `/auth/login?error=${encodeURIComponent(error)}`,
    resetPassword: "/auth/reset-password",
    forgotPassword: "/auth/forgot-password",
    mfa: "/auth/mfa",
  },

  legal: {
    about: "/about",
    impressum: "/impressum",
    privacy: "/privacy",
    terms: "/terms",
    licenses: "/licenses",
    accessibility: "/accessibility",
    security: "/security",
    settings: {
      root: "/settings/legal",
      about: "/settings/legal/about",
      imprint: "/settings/legal/imprint",
      privacy: "/settings/legal/privacy",
      terms: "/settings/legal/terms",
      licenses: "/settings/legal/licenses",
      accessibility: "/settings/legal/accessibility",
      security: "/settings/legal/security",
      history: "/settings/legal/history",
      runtime: "/settings/legal/runtime",
      runtimeTerms: "/settings/legal/runtime/terms",
      runtimePrivacy: "/settings/legal/runtime/privacy",
      runtimeActive: "/settings/legal/runtime/active",
    },
    tenantLegalRuntime: "/settings/tenant/legal-runtime",
    admin: {
      root: "/settings/legal/admin",
      documents: "/settings/legal/admin/documents",
      document: (id: string) => `/settings/legal/admin/documents/${id}`,
      thirdParty: "/settings/legal/admin/third-party",
      publisher: "/settings/legal/admin/publisher",
      glossary: "/settings/legal/admin/glossary",
      templates: "/settings/legal/admin/templates",
      sources: "/settings/legal/admin/sources",
      reviewPackages: "/settings/legal/admin/review-packages",
      drafting: "/settings/legal/admin/drafting",
      issues: "/settings/legal/admin/issues",
      qa: "/settings/legal/admin/qa",
      consistency: "/settings/legal/admin/consistency",
      preLegalFreeze: "/settings/legal/admin/pre-legal-freeze",
      handover: "/settings/legal/admin/handover",
      signoffs: "/settings/legal/admin/signoffs",
      risks: "/settings/legal/admin/risks",
      externalReview: "/settings/legal/admin/external-review",
      counselFeedback: "/settings/legal/admin/counsel-feedback",
      postReviewRevisions: "/settings/legal/admin/post-review-revisions",
      decisions: "/settings/legal/admin/decisions",
      counselClosure: "/settings/legal/admin/counsel-closure",
      releaseRisks: "/settings/legal/admin/release-risks",
      releaseControl: "/settings/legal/admin/release-control",
      runtime: "/settings/legal/admin/runtime",
      runtimeAcceptance: "/settings/legal/admin/runtime-acceptance",
      runtimeHealth: "/settings/legal/admin/runtime-health",
      operationsDiagnostics: "/settings/legal/admin/operations-diagnostics",
    },
  },

  setup: "/setup",
} as const;

const PREFILL_FINANCE_INVOICE_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Legacy Dunning „Neu“ mit Kontext-Parameter (siehe docs/finance/DUNNING_RECEIVABLES_MAPPING.md).
 * Optional: `prefill_finance_invoice_id` nur bei expliziter Brücken-Zuordnung (Phase 3), keine Heuristik.
 */
export function financeDunningNewHandover(
  context: "receivables" | "open_items",
  options?: { prefillFinanceInvoiceId?: string }
) {
  const params = new URLSearchParams();
  params.set("context", context);
  const raw = options?.prefillFinanceInvoiceId?.trim();
  if (raw && PREFILL_FINANCE_INVOICE_UUID_RE.test(raw)) {
    params.set("prefill_finance_invoice_id", raw);
  }
  return `${Routes.finance.dunningNew}?${params.toString()}`;
}

/**
 * Lieferschein „Neu" mit optionalem Auftrags-/Kunden-Kontext (Atlas Stil-2-Deep-Link, AS1.6).
 */
export function financeDeliveryNoteNewFromOrderHref(input: {
  orderId?: string;
  customerId?: string;
}): string {
  const params = new URLSearchParams();
  if (input.orderId) params.set("order_id", input.orderId);
  if (input.customerId) params.set("customer_id", input.customerId);
  const query = params.toString();
  return query
    ? `${Routes.finance.deliveryNotes}/new?${query}`
    : `${Routes.finance.deliveryNotes}/new`;
}
