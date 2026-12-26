/**
 * P3-03: Setup tasks registry - data only, no wizard UI flow.
 * Spec: p3_plus_module_integration_badges_setup_tasks
 */

export type SetupTask = {
  task_id: string;
  title_i18n_key: string;
  route: string;
  section_id: string;
  weight: number;
  addon_id?: string;
  /** P3.1-07: true when entitlement is suspended/expired */
  locked?: boolean;
};

export type SetupStep = {
  step_id: string;
  title_i18n_key: string;
  tasks: SetupTask[];
  completed_count?: number;
};

const BASE_STEPS: Omit<SetupStep, "completed_count">[] = [
  {
    step_id: "company",
    title_i18n_key: "setup.step.company",
    tasks: [
      { task_id: "company_profile", title_i18n_key: "setup.task.company_profile", route: "/company/profile", section_id: "company_profile", weight: 2 },
      { task_id: "company_legal_entities", title_i18n_key: "setup.task.company_legal_entities", route: "/company/legal-entities", section_id: "company_legal", weight: 3 },
      {
        task_id: "company_locations_addresses",
        title_i18n_key: "setup.task.company_locations_addresses",
        route: "/company/locations",
        section_id: "company_locations_addresses",
        weight: 3,
      },
    ],
  },
  {
    step_id: "app",
    title_i18n_key: "setup.step.app",
    tasks: [
      {
        task_id: "app_locale",
        title_i18n_key: "setup.task.app_locale",
        route: "/settings/app/locale?section=tenant-default-language",
        section_id: "app_locale",
        weight: 1,
      },
      {
        task_id: "app_currency",
        title_i18n_key: "setup.task.app_currency",
        route: "/settings/app/locale?section=regional-formats",
        section_id: "app_currency",
        weight: 1,
      },
    ],
  },
  {
    step_id: "modules",
    title_i18n_key: "setup.step.modules",
    tasks: [
      { task_id: "modules_hr_sequences", title_i18n_key: "setup.task.modules_hr_sequences", route: "/settings/modules/hr/sequences", section_id: "modules_hr", weight: 2 },
      { task_id: "modules_finance_sequences", title_i18n_key: "setup.task.modules_finance_sequences", route: "/settings/modules/finance/sequences", section_id: "modules_finance", weight: 2 },
      {
        task_id: "modules_documents_foundation",
        title_i18n_key: "setup.task.documents_foundation",
        route: "/settings/modules/documents",
        section_id: "documents_foundation",
        weight: 3,
      },
    ],
  },
];

const ADDON_TASKS: Record<string, SetupTask[]> = {
  email_plus: [
    { task_id: "email_plus_sync", title_i18n_key: "setup.task.email_plus_sync", route: "/settings/integrations/email", section_id: "email_plus_sync", weight: 3, addon_id: "email_plus" },
    { task_id: "email_plus_reply_to", title_i18n_key: "setup.task.email_plus_reply_to", route: "/settings/integrations/email", section_id: "email_plus_reply_to", weight: 2, addon_id: "email_plus" },
  ],
  templates_plus: [
    { task_id: "templates_plus_rendering", title_i18n_key: "setup.task.templates_plus_rendering", route: "/settings/templates/rendering", section_id: "templates_plus_rendering", weight: 3, addon_id: "templates_plus" },
    { task_id: "templates_plus_print_check", title_i18n_key: "setup.task.templates_plus_print_check", route: "/settings/templates/print-check", section_id: "templates_plus_print_check", weight: 2, addon_id: "templates_plus" },
  ],
  self_hosted_enterprise: [
    { task_id: "selfhost_mode", title_i18n_key: "setup.task.selfhost_mode", route: "/settings/data-hosting/mode", section_id: "selfhost_mode", weight: 3, addon_id: "self_hosted_enterprise" },
    { task_id: "selfhost_db_config", title_i18n_key: "setup.task.selfhost_db_config", route: "/settings/data-hosting/database", section_id: "selfhost_db_config", weight: 4, addon_id: "self_hosted_enterprise" },
  ],
};

const EFFORT_THRESHOLDS = { short_max: 6, medium_max: 12, long_min: 13 };

export function getEffortLabel(totalWeight: number): "short" | "medium" | "long" {
  if (totalWeight <= EFFORT_THRESHOLDS.short_max) return "short";
  if (totalWeight <= EFFORT_THRESHOLDS.medium_max) return "medium";
  return "long";
}

export type EntitlementStatus = "active" | "trial" | "grace_retry" | "grace_suspended" | "expired" | "cancelled";

/** P3.1-07: Include suspended/expired for locked tasks. */
export function getSetupStepsForTenant(
  addonEntitlements: { addon_id: string; status: EntitlementStatus }[],
  completionStates: { addon_id: string; section_id: string; completed: boolean }[]
): SetupStep[] {
  const steps: SetupStep[] = BASE_STEPS.map((s) => ({
    ...s,
    tasks: [...s.tasks],
    completed_count: 0,
  }));

  const addonStep: SetupStep = {
    step_id: "addons",
    title_i18n_key: "setup.step.addons",
    tasks: [],
    completed_count: 0,
  };

  const lockedStatuses: EntitlementStatus[] = ["grace_suspended", "expired", "cancelled"];

  for (const { addon_id, status } of addonEntitlements) {
    const tasks = ADDON_TASKS[addon_id];
    if (tasks) {
      const isLocked = lockedStatuses.includes(status);
      addonStep.tasks.push(
        ...tasks.map((t) => ({ ...t, locked: isLocked }))
      );
    }
  }

  if (addonStep.tasks.length > 0) {
    addonStep.completed_count = addonStep.tasks.filter((t) =>
      !t.locked &&
      completionStates.some(
        (c) => c.addon_id === t.addon_id && c.section_id === t.section_id && c.completed
      )
    ).length;
    steps.push(addonStep);
  }

  return steps;
}
