/**
 * Add-on Katalog gemäß tools/self-implementation_addon-purchase-options.json (1:1)
 */

export type AddonPricingSeats = {
  model: "subscription_seats";
  currency: string;
  interval_options: string[];
  price_per_seat: Record<string, number>;
  one_time_purchase_allowed: boolean;
  trial_days: number;
};

export type AddonPricingTenant = {
  model: "annual_license_tenant";
  currency: string;
  interval_options: string[];
  price_tenant: Record<string, number>;
  one_time_purchase_allowed: boolean;
  trial_days: number;
};

export type AddonItem = {
  addonId: string;
  name_i18n_key: string;
  icon_key: string;
  summary_i18n_key: string;
  comparison_rows: { title_i18n_key: string; core: boolean; plus: boolean }[];
  pricing: AddonPricingSeats | AddonPricingTenant;
  post_purchase_config_links: { label_i18n_key: string; route: string }[];
};

export const ADDON_CATALOG: AddonItem[] = [
  {
    addonId: "hr_plus",
    name_i18n_key: "plus.addon.hr_plus.name",
    icon_key: "HR",
    summary_i18n_key: "plus.addon.hr_plus.summary",
    comparison_rows: [
      { title_i18n_key: "plus.addon.hr_plus.row.employee_management", core: true, plus: true },
      { title_i18n_key: "plus.addon.hr_plus.row.recruiting", core: false, plus: true },
      { title_i18n_key: "plus.addon.hr_plus.row.onboarding", core: false, plus: true },
      { title_i18n_key: "plus.addon.hr_plus.row.training", core: false, plus: true },
      { title_i18n_key: "plus.addon.hr_plus.row.qualifications", core: false, plus: true },
      { title_i18n_key: "plus.addon.hr_plus.row.timetracking", core: false, plus: true },
      { title_i18n_key: "plus.addon.hr_plus.row.reporting", core: false, plus: true },
    ],
    pricing: {
      model: "subscription_seats",
      currency: "EUR",
      interval_options: ["quarterly", "semiannual", "annual"],
      price_per_seat: { quarterly: 39, semiannual: 72, annual: 132 },
      one_time_purchase_allowed: false,
      trial_days: 14,
    },
    post_purchase_config_links: [
      { label_i18n_key: "plus.config.hr_sequences", route: "/settings/modules/hr/sequences" },
      { label_i18n_key: "plus.config.hr_contract_types", route: "/settings/modules/hr/contract-types" },
    ],
  },
  {
    addonId: "finance_plus",
    name_i18n_key: "plus.addon.finance_plus.name",
    icon_key: "FINANCE",
    summary_i18n_key: "plus.addon.finance_plus.summary",
    comparison_rows: [
      { title_i18n_key: "plus.addon.finance_plus.row.customers_vendors_offers_orders_invoices", core: true, plus: true },
      { title_i18n_key: "plus.addon.finance_plus.row.tax_advanced", core: false, plus: true },
      { title_i18n_key: "plus.addon.finance_plus.row.custom_fields", core: false, plus: true },
      { title_i18n_key: "plus.addon.finance_plus.row.email_templates_integration", core: false, plus: true },
      { title_i18n_key: "plus.addon.finance_plus.row.outbound_assisted", core: false, plus: true },
    ],
    pricing: {
      model: "subscription_seats",
      currency: "EUR",
      interval_options: ["quarterly", "semiannual", "annual"],
      price_per_seat: { quarterly: 45, semiannual: 84, annual: 156 },
      one_time_purchase_allowed: false,
      trial_days: 14,
    },
    post_purchase_config_links: [
      { label_i18n_key: "plus.config.finance_sequences", route: "/settings/modules/finance/sequences" },
      { label_i18n_key: "plus.config.finance_invoicing", route: "/settings/modules/finance/invoicing" },
      { label_i18n_key: "plus.config.company_taxes", route: "/company/taxes" },
    ],
  },
  {
    addonId: "projects_plus",
    name_i18n_key: "plus.addon.projects_plus.name",
    icon_key: "PROJECTS",
    summary_i18n_key: "plus.addon.projects_plus.summary",
    comparison_rows: [
      { title_i18n_key: "plus.addon.projects_plus.row.project_core_hub_and_detail", core: true, plus: true },
      { title_i18n_key: "plus.addon.projects_plus.row.portfolio_global", core: false, plus: true },
      { title_i18n_key: "plus.addon.projects_plus.row.compliance_global", core: false, plus: true },
      { title_i18n_key: "plus.addon.projects_plus.row.reporting_advanced", core: false, plus: true },
    ],
    pricing: {
      model: "subscription_seats",
      currency: "EUR",
      interval_options: ["quarterly", "semiannual", "annual"],
      price_per_seat: { quarterly: 49, semiannual: 90, annual: 168 },
      one_time_purchase_allowed: false,
      trial_days: 14,
    },
    post_purchase_config_links: [
      { label_i18n_key: "plus.config.projects_sequences", route: "/settings/modules/projects/sequences" },
      { label_i18n_key: "plus.config.projects_workflows", route: "/settings/modules/projects/workflows" },
    ],
  },
  {
    addonId: "email_plus",
    name_i18n_key: "plus.addon.email_plus.name",
    icon_key: "EMAIL",
    summary_i18n_key: "plus.addon.email_plus.summary",
    comparison_rows: [
      { title_i18n_key: "plus.addon.email_plus.row.inbound_logging_core", core: true, plus: true },
      { title_i18n_key: "plus.addon.email_plus.row.realtime_sync", core: false, plus: true },
      { title_i18n_key: "plus.addon.email_plus.row.dynamic_reply_to", core: false, plus: true },
      { title_i18n_key: "plus.addon.email_plus.row.outbound_rules", core: false, plus: true },
    ],
    pricing: {
      model: "subscription_seats",
      currency: "EUR",
      interval_options: ["quarterly", "semiannual", "annual"],
      price_per_seat: { quarterly: 19, semiannual: 36, annual: 66 },
      one_time_purchase_allowed: false,
      trial_days: 14,
    },
    post_purchase_config_links: [
      { label_i18n_key: "plus.config.email_settings", route: "/settings/integrations/email" },
    ],
  },
  {
    addonId: "templates_plus",
    name_i18n_key: "plus.addon.templates_plus.name",
    icon_key: "TEMPLATES",
    summary_i18n_key: "plus.addon.templates_plus.summary",
    comparison_rows: [
      { title_i18n_key: "plus.addon.templates_plus.row.basic_templates_core", core: true, plus: true },
      { title_i18n_key: "plus.addon.templates_plus.row.advanced_rendering", core: false, plus: true },
      { title_i18n_key: "plus.addon.templates_plus.row.fulltext_index", core: false, plus: true },
      { title_i18n_key: "plus.addon.templates_plus.row.print_check_enhanced", core: false, plus: true },
    ],
    pricing: {
      model: "subscription_seats",
      currency: "EUR",
      interval_options: ["quarterly", "semiannual", "annual"],
      price_per_seat: { quarterly: 25, semiannual: 48, annual: 90 },
      one_time_purchase_allowed: false,
      trial_days: 14,
    },
    post_purchase_config_links: [
      { label_i18n_key: "plus.config.company_branding", route: "/company/branding" },
      { label_i18n_key: "plus.config.templates_library", route: "/settings/templates/library" },
      { label_i18n_key: "plus.config.templates_rendering", route: "/settings/templates/rendering" },
    ],
  },
  {
    addonId: "self_hosted_enterprise",
    name_i18n_key: "plus.addon.self_hosted_enterprise.name",
    icon_key: "SERVER",
    summary_i18n_key: "plus.addon.self_hosted_enterprise.summary",
    comparison_rows: [
      { title_i18n_key: "plus.addon.self_hosted_enterprise.row.managed_cloud_default", core: true, plus: true },
      { title_i18n_key: "plus.addon.self_hosted_enterprise.row.self_hosted_db", core: false, plus: true },
      { title_i18n_key: "plus.addon.self_hosted_enterprise.row.self_hosted_storage_optional", core: false, plus: true },
      { title_i18n_key: "plus.addon.self_hosted_enterprise.row.backup_restore_controls", core: false, plus: true },
    ],
    pricing: {
      model: "annual_license_tenant",
      currency: "EUR",
      interval_options: ["annual"],
      price_tenant: { annual: 2400 },
      one_time_purchase_allowed: false,
      trial_days: 14,
    },
    post_purchase_config_links: [
      { label_i18n_key: "plus.config.data_hosting_mode", route: "/settings/data-hosting/mode" },
      { label_i18n_key: "plus.config.data_hosting_database", route: "/settings/data-hosting/database" },
      { label_i18n_key: "plus.config.data_hosting_storage", route: "/settings/data-hosting/storage" },
      { label_i18n_key: "plus.config.data_hosting_backups", route: "/settings/data-hosting/backups" },
    ],
  },
];

export function getAddonById(addonId: string): AddonItem | undefined {
  return ADDON_CATALOG.find((a) => a.addonId === addonId);
}

/**
 * Formatiert einen Betrag in der angegebenen Währung.
 * Verwendet die im System hinterlegte Währungseinstellung des Tenants.
 * amount: Betrag in Hauptwährungseinheiten (z.B. 39 für 39,00 €)
 */
export function formatPrice(
  amount: number,
  currencyCode: string,
  locale: string = "de-DE"
): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currencyCode,
    minimumFractionDigits: 2,
  }).format(amount);
}
