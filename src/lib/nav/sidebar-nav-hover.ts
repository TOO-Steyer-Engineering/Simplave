/**
 * Sidebar HoverCard — i18n-Keys pro Navigations-href (Titel + Kurzbeschreibung).
 * Siehe SidebarItemLink in SidebarNav.tsx.
 */

import { Routes } from "@/lib/routes";
import {
  FINANCE_NAV_TREE_CONTROL_SUBITEM_ORDER,
  FINANCE_NAV_TREE_CORE_ORDER,
  FINANCE_NAV_TREE_DOCUMENTS_SUBITEM_ORDER,
  FINANCE_NAV_TREE_OPERATIONS_ORDER,
  FINANCE_NAV_TREE_OPERATIONS_PLUS_ORDER,
  FINANCE_NAV_TREE_PLAN_BUDGET_ORDER,
} from "@/lib/finance/finance-core-nav";
import { HR_PAYROLL_NAV_ORDER } from "@/lib/hr/hr-payroll-nav";
import {
  PROJECT_REPORTS_NAV_TAB_ORDER,
} from "@/lib/projects/projects-reports-nav";
import {
  SETTINGS_NAV_APP_ORDER,
  SETTINGS_NAV_COMPANY_ORDER,
  SETTINGS_NAV_FUNCTIONS_ORDER,
  SETTINGS_NAV_HR_ORDER,
  SETTINGS_NAV_FINANCE_DATEV_ORDER,
  SETTINGS_NAV_PLUS_ORDER,
  SETTINGS_NAV_HELP_ORDER,
  SETTINGS_NAV_SEQUENCES_ORDER,
} from "@/lib/settings/settings-nav";

export type SidebarNavHoverI18nKeys = { titleKey: string; bodyKey: string };

const H = (titleKey: string, bodyKey: string): SidebarNavHoverI18nKeys => ({
  titleKey,
  bodyKey,
});

/** Feste Zuordnung href → Hover-Texte (wiederverwendet bestehende Seiten-Untertitel wo möglich). */
const SIDEBAR_NAV_HOVER_BY_HREF: Record<string, SidebarNavHoverI18nKeys> = {
  // Dashboard
  [Routes.dashboard]: H("nav.overview", "dashboard.overview.subtitle"),
  [Routes.mail.root]: H("nav.mail", "mail.noAccountsHint"),
  [Routes.mail.calendar]: H("nav.mailCalendar", "mail.calendar.subtitle"),
  [Routes.hr.notifications]: H("nav.internalAnnouncements", "dashboard.notifications.compose.pageHint"),
  [Routes.mail.signature]: H("nav.appMailSignature", "settings.mailSignature.intro"),
  [Routes.settings.app.mailSignature]: H("nav.appMailSignature", "settings.mailSignature.intro"),
  [Routes.tasks.root]: H("nav.tasks", "dashboard.tasks.pageSubtitle"),
  [Routes.selfService.timetracking]: H("nav.timeTracking", "selfService.hub.timetrackingHint"),
  [Routes.org.chart]: H("nav.orgChart", "orgChart.subtitle"),

  // CRM
  [Routes.crm.dashboard]: H("nav.crmDashboard", "crm.dashboard.description"),
  [Routes.crm.pipeline]: H("nav.crmPipeline", "crm.pipeline.description"),
  [Routes.crm.leads]: H("nav.crmLeads", "crm.leads.description"),
  [Routes.crm.opportunities]: H("nav.crmOpportunities", "crm.opportunities.description"),
  [Routes.crm.customers]: H("nav.crmCustomers", "crm.customers.description"),

  // Inventory
  [Routes.inventory.root]: H("nav.inventoryOverview", "inventory.dashboard.description"),
  [Routes.inventory.articles]: H("nav.inventoryArticles", "inventory.articlesDescription"),
  [Routes.inventory.stock]: H("nav.inventoryStock", "inventory.stockDescription"),
  [Routes.inventory.movements]: H("nav.inventoryMovements", "inventory.movementsDescription"),
  [Routes.inventory.transfers]: H("nav.inventoryTransfers", "inventory.transfersHint"),
  [Routes.inventory.reservations]: H("nav.inventoryReservations", "inventory.reservationsDescription"),
  [Routes.inventory.counts]: H("nav.inventoryCounts", "inventory.countsDescription"),

  // Projekte
  [Routes.projects.root]: H("nav.projectOverview", "projects.subtitle"),
  [Routes.projects.list]: H("nav.projectList", "projects.list.subtitle"),
  [Routes.projects.siteLogs]: H("nav.siteLogs", "projects.siteLog.overviewSubtitle"),
  [Routes.projects.reports]: H("nav.projectReports", "projectReports.subtitle"),
  [Routes.projects.reportsStatus]: H("projectReports.status", "nav.hover.projectReportsStatus"),
  [Routes.projects.reportsMilestones]: H("projectReports.milestones", "nav.hover.projectReportsMilestones"),
  [Routes.projects.reportsKpi]: H("projectReports.kpiCockpit", "nav.hover.projectReportsKpi"),
  [Routes.projects.reportsHeatmaps]: H("projectReports.heatmaps", "nav.hover.projectReportsHeatmaps"),
  [Routes.projects.reportsSnapshots]: H("projectReports.snapshots", "nav.hover.projectReportsSnapshots"),
  [Routes.projects.portfolio]: H("nav.portfolio", "projectPortfolio.subtitle"),
  [Routes.projects.compliance]: H("nav.compliance", "projectCompliance.subtitle"),
  [Routes.projects.members]: H("nav.projectMembers", "projects.members.pageSubtitle"),

  // Partner (Finanz)
  [Routes.finance.partners]: H("finance.partnersDashboard.title", "finance.partnersDashboard.description"),
  [Routes.finance.customers]: H("nav.customers", "financeCustomers.subtitle"),
  [Routes.finance.vendors]: H("nav.vendors", "financeVendors.subtitle"),
  [Routes.finance.contacts]: H("nav.contactBook", "financeContacts.subtitle"),

  // Finanz — Hub-Einträge
  [Routes.finance.root]: H("finance.navigation.overviewHoverTitle", "finance.navigation.overviewHoverBody"),
  [Routes.finance.receiptScan]: H("finance.receiptScan.title", "finance.receiptScan.subtitle"),
  [Routes.finance.steering]: H(
    "finance.navigation.steering",
    "finance.steeringSingleView.pageSubtitle",
  ),
  [Routes.finance.planBudget]: H("finance.navigation.planBudget", "finance.navigation.planBudgetSubline"),
  [Routes.finance.sales]: H("finance.navigation.sales", "finance.navigation.salesSubline"),
  [Routes.finance.receivablesReporting]: H(
    "nav.receivablesReporting",
    "financeReceivablesReporting.subtitle",
  ),
  [Routes.finance.documents]: H("finance.navigation.documents", "nav.hover.financeDocuments"),
  [Routes.finance.control]: H("finance.navigation.control", "nav.hover.financeControl"),

  // Finanz — Plan / Budget
  [Routes.finance.budgetVsActual]: H(
    "finance.navigation.budgetVsActual",
    "finance.navigation.budgetVsActualHoverBody",
  ),
  [Routes.finance.actualFamiliesComparison]: H(
    "finance.navigation.actualFamiliesComparison",
    "finance.navigation.actualFamiliesComparisonHoverBody",
  ),

  // Finanz — Vertrieb
  [Routes.finance.offers]: H("nav.offers", "financeOffers.subtitle"),
  [Routes.finance.orders]: H("nav.orders", "financeOrders.subtitle"),
  [Routes.finance.invoicesCore]: H("nav.invoices", "financeInvoices.subtitle"),
  [Routes.finance.creditNotes]: H("nav.creditNotes", "financeCreditNotes.subtitle"),
  [Routes.finance.dunning]: H("nav.dunning", "financeDunning.subtitle"),

  // Finanz — Operationen
  [Routes.finance.openItems]: H("nav.openItems", "financeOpenItems.subtitle"),
  [Routes.finance.accountsPayable]: H("nav.accountsPayable", "financeAccountsPayable.subtitle"),
  [Routes.finance.datevExport]: H("finance.navigation.datevExport", "finance.datevExport.subtitle"),
  [Routes.finance.apLiabilitiesSteering]: H("nav.apLiabilitiesSteering", "nav.hover.apLiabilitiesSteering"),
  [Routes.finance.payments]: H("nav.payments", "financePayments.subtitle"),
  [Routes.finance.employeePaymentRuns]: H("nav.employeePaymentRuns", "nav.hover.employeePaymentRuns"),
  [Routes.finance.employeePaymentRunVisibility]: H(
    "nav.employeePaymentRunVisibility",
    "nav.hover.employeePaymentRunVisibility",
  ),
  [Routes.finance.receivablesAnalytics]: H(
    "nav.receivablesAnalytics",
    "financeReceivablesPlusAnalytics.subtitle",
  ),
  [Routes.finance.tax]: H("nav.taxManagement", "financeTax.subtitle"),
  [Routes.finance.templates]: H("nav.emailTemplates", "financeTemplates.subtitle"),

  // Finanz — Belege
  [Routes.finance.deliveryNotes]: H("nav.deliveryNotes", "financeDeliveryNotes.subtitle"),
  [Routes.finance.proformaInvoices]: H("nav.proformaInvoices", "financeProformaInvoice.subtitle"),
  [Routes.finance.receipts]: H("nav.receipts", "financeReceipt.subtitle"),
  [Routes.finance.expenseReceipts]: H("nav.expenseReceipts", "financeExpenseReceipt.subtitle"),
  [Routes.finance.paymentConfirmations]: H(
    "nav.paymentConfirmations",
    "financePaymentConfirmation.subtitle",
  ),

  // Finanz — Kontrolle
  [Routes.finance.documentRegistry]: H("nav.documentRegistry", "documentRegistry.subtitle"),
  [Routes.finance.audit]: H("nav.auditLog", "financeAudit.subtitle"),
  [Routes.finance.vendorPaymentRuns]: H("nav.vendorPaymentRuns", "financeVendorPaymentRun.subtitle"),
  [Routes.finance.vendorPaymentReporting]: H(
    "nav.vendorPaymentReporting",
    "financeVendorPaymentReporting.subtitle",
  ),
  [Routes.finance.customFields]: H("nav.customFields", "nav.hover.financeCustomFields"),

  // HR
  [Routes.hr.root]: H("nav.hrOverview", "nav.hover.hrOverview"),
  [Routes.hr.employees]: H("nav.employees", "dashboard.personnel.hrCore.employees.list.subtitle"),
  [Routes.hr.payroll]: H("nav.payroll", "dashboard.personnel.hrCore.payroll.subtitle"),
  [Routes.hr.payrollPeriods]: H(
    "dashboard.personnel.hrCore.payroll.periods",
    "nav.hover.hrPayrollPeriods",
  ),
  [Routes.hr.payrollMonthlyData]: H(
    "dashboard.personnel.hrCore.payroll.tabs.monthlyData",
    "nav.hover.hrPayrollMonthlyData",
  ),
  [Routes.hr.payrollAllowances]: H(
    "dashboard.personnel.hrCore.payroll.tabs.allowancesBenefits",
    "nav.hover.hrPayrollAllowances",
  ),
  [Routes.hr.payrollDatev]: H(
    "dashboard.personnel.hrCore.payroll.datevConfig",
    "nav.hover.hrPayrollDatev",
  ),
  [Routes.hr.payrollExport]: H(
    "dashboard.personnel.hrCore.payroll.export",
    "nav.hover.hrPayrollExport",
  ),
  [Routes.hr.documents]: H("nav.hrDocuments", "hrDocuments.subtitle"),
  [Routes.hr.reports]: H("nav.reports", "dashboard.personnel.hrCore.reports.subtitle"),
  [Routes.hr.audit]: H("nav.auditLog", "audit.subtitle"),

  // Planung
  [Routes.planning.my]: H("nav.myPlanning", "nav.hover.myPlanning"),
  [Routes.planning.calendar]: H("nav.overallCalendar", "dashboard.overview.planning.description"),

  // Dokumentenplattform
  [Routes.documentsPlatform.root]: H("nav.documentsPlatformHub", "documentsPlatform.pageIntro"),

  // Notizen
  [Routes.notes.root]: H("nav.notesHub", "notes.subtitle"),
  [Routes.collections.root]: H("nav.collectionsHub", "collections.subtitle"),
  [Routes.files.root]: H("nav.filesHub", "files.subtitle"),
  [Routes.office.root]: H("nav.officeHub", "office.subtitle"),

  // Self-Service
  [Routes.selfService.root]: H("nav.selfService", "selfService.subtitle"),
  [Routes.selfService.assets]: H("selfService.myEquipment", "selfService.hub.assetsHint"),
  [Routes.manager]: H("nav.manager", "nav.hover.manager"),

  // Einstellungen — Hub-Einträge
  [Routes.settings.app.locale]: H("nav.settingsGeneral", "nav.hover.settingsGeneral"),
  [Routes.company.profile]: H("nav.settingsCompany", "nav.hover.settingsCompany"),
  [Routes.settings.modules.finance.sequences]: H("nav.sequences", "settings.sequencesHubDesc"),
  [Routes.settings.modules.documents]: H("nav.documentsPlatform", "documentsPlatform.pageIntro"),
  [Routes.settings.dataHosting.status]: H("nav.systemStatus", "nav.hover.systemStatus"),
  [Routes.settings.setupWizard]: H("nav.setupWizard", "nav.hover.setupWizard"),
  [Routes.settings.plus.overview]: H("nav.plusAddons", "nav.hover.plusOverview"),

  // Einstellungen — Allgemein
  [Routes.settings.app.design]: H("nav.appDesign", "nav.hover.appDesign"),
  [Routes.settings.app.notifications]: H("nav.notifications", "nav.hover.appNotifications"),
  [Routes.settings.app.security]: H("security.navLabel", "nav.hover.appSecurity"),

  // Einstellungen — Unternehmen
  [Routes.company.locations]: H("nav.companyAddressesAndLocations", "company.addressesAndLocations.desc"),
  [Routes.company.legalEntities]: H("nav.companyLegalEntities", "company.legalEntitiesDesc"),
  [Routes.company.banking]: H("nav.companyBankAccounts", "company.bankingDesc"),
  [Routes.company.branding]: H("nav.branding", "company.brandingDesc"),
  [Routes.settings.company.tenants]: H("nav.manageTenants", "nav.hover.manageTenants"),

  // Einstellungen — Nummernkreise
  [Routes.settings.modules.projects.sequences]: H("nav.projectsSequences", "financeSequences.subtitleProjects"),
  [Routes.settings.modules.hr.sequences]: H("nav.hrSequences", "financeSequences.subtitleHr"),
  [Routes.settings.modules.hr.datev]: H("settings.hr.datev.nav", "settings.hr.datev.subtitle"),
  [Routes.settings.modules.finance.datev]: H("settings.finance.datev.nav", "settings.finance.datev.subtitle"),
  [Routes.settings.modules.finance.taxes]: H("settings.taxes.nav", "settings.taxes.subtitle"),
  [Routes.settings.modules.finance.partyFields]: H(
    "nav.financePartyFields",
    "financePartyFields.subtitle",
  ),
  [Routes.settings.modules.finance.mailTexts]: H("financeMail.settings.nav", "financeMail.settings.intro"),
  [Routes.settings.modules.finance.documentTexts]: H("financeOffers.texts.settingsNav", "financeOffers.texts.settingsIntro"),

  // Einstellungen — Funktionen
  [Routes.settings.access]: H("settings.access.navTitle", "settings.access.subtitle"),
  [Routes.settings.accessRoles]: H(
    "settings.access.actions.manageRoles",
    "settings.access.roleDialog.description",
  ),
  [Routes.settings.accessTaskAssignment]: H(
    "settings.access.actions.taskAssignment",
    "settings.tasksModule.description",
  ),
  [Routes.settings.integrations.email]: H("nav.email", "nav.hover.emailIntegration"),
  [Routes.settings.integrations.claude]: H("mcp.settings.navTitle", "mcp.settings.intro"),

  // Einstellungen — Systemstatus
  [Routes.settings.dataHosting.database]: H("nav.dataHostingDatabase", "nav.hover.dataHostingDatabase"),
  [Routes.settings.integrations.automations]: H("automations.tabs.workflows", "automations.easy.intro"),
  [Routes.settings.integrations.automationsRuns]: H("automations.tabs.runs", "automations.status.title"),
  [Routes.settings.integrations.automationsExpert]: H("automations.tabs.expert", "automations.subtitle"),
  [Routes.settings.dataHosting.ai]: H("configureAi.title", "configureAi.subtitle"),

  // Einstellungen — Plus
  [Routes.settings.plus.marketplace]: H("plus.marketplace.title", "nav.hover.plusMarketplace"),
  [Routes.settings.plus.licenses]: H("plus.licenses.title", "nav.hover.plusLicenses"),
  [Routes.settings.plus.access]: H("plus.access.title", "nav.hover.plusAccess"),
  [Routes.settings.plus.downgradeExport]: H("plus.downgradeExport.title", "nav.hover.plusDowngradeExport"),

  // Support
  [Routes.support.overview]: H("support.overview.title", "nav.hover.supportOverview"),
  [Routes.support.docs]: H("support.docs.title", "nav.hover.supportDocs"),
  [Routes.support.tickets]: H("support.tickets.title", "nav.hover.supportTickets"),
  [Routes.legal.settings.root]: H("legal.settings.title", "nav.hover.legalSettings"),
  [Routes.legal.settings.about]: H("legal.about.title", "legal.footerDialog.fallback.about"),
  [Routes.support.changelog]: H("support.changelog.title", "nav.hover.supportChangelog"),
};

/** Alle Sidebar-hrefs mit Hover-Eintrag (für Tests / Vollständigkeitsprüfung). */
export const SIDEBAR_NAV_HOVER_HREFS = Object.keys(SIDEBAR_NAV_HOVER_BY_HREF);

export function sidebarNavHoverI18nKeys(href: string): SidebarNavHoverI18nKeys | null {
  return SIDEBAR_NAV_HOVER_BY_HREF[href] ?? null;
}

export function resolveSidebarNavHoverCard(
  href: string,
  t: (key: string) => string,
): { title: string; body: string } | undefined {
  const keys = sidebarNavHoverI18nKeys(href);
  if (!keys) return undefined;
  return { title: t(keys.titleKey), body: t(keys.bodyKey) };
}

/** Registriert fehlende Kern-Routen aus Nav-Order-Listen (Entwicklungs-Hinweis). */
export function assertSidebarNavHoverCoverage(): void {
  const ordered = [
    ...FINANCE_NAV_TREE_CORE_ORDER,
    ...FINANCE_NAV_TREE_PLAN_BUDGET_ORDER,
    ...FINANCE_NAV_TREE_OPERATIONS_ORDER,
    ...FINANCE_NAV_TREE_OPERATIONS_PLUS_ORDER,
    Routes.finance.receiptScan,
    ...FINANCE_NAV_TREE_DOCUMENTS_SUBITEM_ORDER,
    ...FINANCE_NAV_TREE_CONTROL_SUBITEM_ORDER,
    ...HR_PAYROLL_NAV_ORDER,
    ...PROJECT_REPORTS_NAV_TAB_ORDER,
    ...SETTINGS_NAV_APP_ORDER,
    ...SETTINGS_NAV_COMPANY_ORDER,
    ...SETTINGS_NAV_SEQUENCES_ORDER,
    ...SETTINGS_NAV_HR_ORDER,
    ...SETTINGS_NAV_FINANCE_DATEV_ORDER,
    ...SETTINGS_NAV_FUNCTIONS_ORDER,
    Routes.settings.dataHosting.status,
    ...SETTINGS_NAV_PLUS_ORDER,
    ...SETTINGS_NAV_HELP_ORDER,
  ];
  const missing = ordered.filter((href) => !SIDEBAR_NAV_HOVER_BY_HREF[href]);
  if (missing.length > 0 && process.env.NODE_ENV === "development") {
    console.warn("[sidebar-nav-hover] Fehlende Hover-Einträge:", missing);
  }
}
