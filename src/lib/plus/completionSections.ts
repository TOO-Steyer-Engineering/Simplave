/**
 * P3-01: Canonical section IDs per addon for completion tracking.
 * Spec: p3_plus_module_integration_badges_setup_tasks
 */

export const PLUS_COMPLETION_SECTIONS = {
  email_plus: [
    "email_plus_sync",
    "email_plus_reply_to",
    "email_plus_outbound_rules",
  ] as const,
  templates_plus: [
    "templates_plus_rendering",
    "templates_plus_fulltext_index",
    "templates_plus_print_check",
  ] as const,
  self_hosted_enterprise: [
    "selfhost_mode",
    "selfhost_db_config",
    "selfhost_storage",
    "selfhost_backups",
    "selfhost_retention",
  ] as const,
} as const;

export type EmailPlusSection = (typeof PLUS_COMPLETION_SECTIONS.email_plus)[number];
export type TemplatesPlusSection = (typeof PLUS_COMPLETION_SECTIONS.templates_plus)[number];
export type SelfHostedSection = (typeof PLUS_COMPLETION_SECTIONS.self_hosted_enterprise)[number];

export type AddonSectionId =
  | EmailPlusSection
  | TemplatesPlusSection
  | SelfHostedSection;

export function getSectionsForAddon(addonId: string): readonly string[] {
  const sections = PLUS_COMPLETION_SECTIONS[addonId as keyof typeof PLUS_COMPLETION_SECTIONS];
  return sections ?? [];
}
