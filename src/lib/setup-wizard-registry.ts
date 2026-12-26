/**
 * Setup Wizard Registry
 * Zentrale Quelle für Tasks/Steps/Completion/Deep-Links.
 * Labels/Hints über i18n: settings.setupWizard.steps.<id>.label, settings.setupWizard.tasks.<id>.label
 */
export const SETUP_WIZARD_ROUTES = {
  initialInstall: "/setup",
  reRun: "/settings/setup-wizard",
} as const;

export interface WizardTask {
  id: string;
  labelKey: string;
  route: string;
  block_id: string;
  weight: number;
  required: boolean;
  placeholder_block?: boolean;
}

export interface WizardStep {
  id: string;
  labelKey: string;
  order: number;
  routes: string[];
  tasks: WizardTask[];
}

export const WIZARD_STEPS: WizardStep[] = [
  {
    id: "step_company_basics",
    labelKey: "settings.setupWizard.steps.step_company_basics",
    order: 10,
    routes: ["/company/profile", "/company/legal-entities"],
    tasks: [
      { id: "task_company_display_name_country", labelKey: "settings.setupWizard.tasks.task_company_display_name_country.label", route: "/company/profile", block_id: "company_core_identity", weight: 2, required: true },
      { id: "task_legal_entity_minimum", labelKey: "settings.setupWizard.tasks.task_legal_entity_minimum.label", route: "/company/legal-entities", block_id: "legal_entity_identity", weight: 3, required: true },
    ],
  },
  {
    id: "step_company_addresses",
    labelKey: "settings.setupWizard.steps.step_company_addresses",
    order: 20,
    routes: ["/company/locations"],
    tasks: [
      {
        id: "task_company_addresses_locations",
        labelKey: "settings.setupWizard.tasks.task_company_addresses_locations.label",
        route: "/company/locations",
        block_id: "company_addresses_locations",
        weight: 5,
        required: true,
      },
    ],
  },
  {
    id: "step_company_finance_ids",
    labelKey: "settings.setupWizard.steps.step_company_finance_ids",
    order: 30,
    routes: ["/company/banking", "/company/taxes"],
    tasks: [
      { id: "task_bank_account_minimum", labelKey: "settings.setupWizard.tasks.task_bank_account_minimum.label", route: "/company/banking", block_id: "bank_accounts", weight: 4, required: true },
      { id: "task_tax_ids", labelKey: "settings.setupWizard.tasks.task_tax_ids.label", route: "/company/taxes", block_id: "company_tax_ids", weight: 3, required: false, placeholder_block: true },
    ],
  },
  {
    id: "step_app_basics",
    labelKey: "settings.setupWizard.steps.step_app_basics",
    order: 40,
    routes: ["/settings/app/locale"],
    tasks: [
      {
        id: "task_locale",
        labelKey: "settings.setupWizard.tasks.task_locale.label",
        route: "/settings/app/locale?section=tenant-default-language",
        block_id: "app_locale",
        weight: 2,
        required: true,
        placeholder_block: true,
      },
      {
        id: "task_currency",
        labelKey: "settings.setupWizard.tasks.task_currency.label",
        route: "/settings/app/locale?section=regional-formats",
        block_id: "app_currency",
        weight: 2,
        required: true,
        placeholder_block: true,
      },
    ],
  },
  {
    id: "step_modules_minimum",
    labelKey: "settings.setupWizard.steps.step_modules_minimum",
    order: 50,
    routes: ["/settings/modules/finance/sequences", "/settings/modules/hr/sequences", "/settings/modules/projects/sequences"],
    tasks: [
      { id: "task_finance_sequences", labelKey: "settings.setupWizard.tasks.task_finance_sequences.label", route: "/settings/modules/finance/sequences", block_id: "finance_sequences", weight: 4, required: true, placeholder_block: true },
      { id: "task_hr_sequences", labelKey: "settings.setupWizard.tasks.task_hr_sequences.label", route: "/settings/modules/hr/sequences", block_id: "hr_sequences", weight: 3, required: false, placeholder_block: true },
      { id: "task_projects_sequences", labelKey: "settings.setupWizard.tasks.task_projects_sequences.label", route: "/settings/modules/projects/sequences", block_id: "projects_sequences", weight: 3, required: false, placeholder_block: true },
    ],
  },
  {
    id: "step_documents_foundation",
    labelKey: "settings.setupWizard.steps.step_documents_foundation",
    order: 55,
    routes: ["/settings/modules/documents"],
    tasks: [
      {
        id: "task_documents_minimum",
        labelKey: "settings.setupWizard.tasks.task_documents_minimum.label",
        route: "/settings/modules/documents",
        block_id: "documents_foundation",
        weight: 3,
        required: false,
      },
    ],
  },
  {
    id: "step_templates_optional",
    labelKey: "settings.setupWizard.steps.step_templates_optional",
    order: 60,
    routes: ["/settings/templates/library", "/company/branding"],
    tasks: [
      { id: "task_branding_letterhead_optional", labelKey: "settings.setupWizard.tasks.task_branding_letterhead_optional.label", route: "/company/branding", block_id: "letterhead_assets", weight: 2, required: false },
      { id: "task_templates_optional", labelKey: "settings.setupWizard.tasks.task_templates_optional.label", route: "/settings/templates/library", block_id: "templates_library", weight: 4, required: false, placeholder_block: true },
    ],
  },
];

export const EFFORT_BUCKET_THRESHOLDS = {
  kurz_max: 6,
  mittel_max: 12,
  lang_min: 13,
} as const;

export const AUTO_EVALUATED_BLOCK_IDS = new Set([
  "company_core_identity",
  "legal_entity_identity",
  "company_addresses_locations",
  "bank_accounts",
  "documents_foundation",
]);

export function isAutoEvaluatedBlock(blockId: string): boolean {
  return AUTO_EVALUATED_BLOCK_IDS.has(blockId);
}

export function getFlatWizardTasks(): WizardTask[] {
  return [...WIZARD_STEPS]
    .sort((a, b) => a.order - b.order)
    .flatMap((step) => step.tasks);
}

export function getWizardTaskById(id: string): WizardTask | undefined {
  return getFlatWizardTasks().find((t) => t.id === id);
}

export function getWizardTaskIndex(id: string): number {
  return getFlatWizardTasks().findIndex((t) => t.id === id);
}

export function getNextWizardTaskId(currentId: string): string | null {
  const flat = getFlatWizardTasks();
  const idx = getWizardTaskIndex(currentId);
  if (idx < 0 || idx >= flat.length - 1) return null;
  return flat[idx + 1].id;
}

export function getPreviousWizardTaskId(currentId: string): string | null {
  const idx = getWizardTaskIndex(currentId);
  if (idx <= 0) return null;
  return getFlatWizardTasks()[idx - 1].id;
}

export function getWizardEffortLabel(totalWeight: number): "short" | "medium" | "long" {
  if (totalWeight <= EFFORT_BUCKET_THRESHOLDS.kurz_max) return "short";
  if (totalWeight <= EFFORT_BUCKET_THRESHOLDS.mittel_max) return "medium";
  return "long";
}

export type WizardTaskResolution = {
  completedTaskIds: Set<string>;
  skippedTaskIds: Set<string>;
  autoBlocks: Record<string, boolean>;
};

export function getFirstOpenWizardTaskId(resolution: WizardTaskResolution): string {
  const flat = getFlatWizardTasks();
  for (const task of flat) {
    if (isWizardTaskDone(task, resolution)) continue;
    return task.id;
  }
  return flat[0]?.id ?? "task_company_display_name_country";
}

export function isWizardTaskDone(task: WizardTask, resolution: WizardTaskResolution): boolean {
  if (resolution.completedTaskIds.has(task.id)) return true;
  if (resolution.skippedTaskIds.has(task.id)) return true;
  if (isAutoEvaluatedBlock(task.block_id) && resolution.autoBlocks[task.block_id]) return true;
  return false;
}
