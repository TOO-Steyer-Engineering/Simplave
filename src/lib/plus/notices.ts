/**
 * P3-02: Compute config-required notices for Plus Overview.
 * Spec: p3_plus_module_integration_badges_setup_tasks
 */

import type { CompletionState } from "./completion";
import { getSectionsForAddon } from "./completionSections";

export type PlusNoticeLink = {
  label_i18n_key: string;
  route: string;
};

export type PlusNotice = {
  id: string;
  severity: "info" | "warning";
  title_i18n_key: string;
  body_i18n_key?: string;
  links: PlusNoticeLink[];
};

type Entitlement = {
  addon_id: string;
  status: string;
};

const NOTICE_RULES: {
  addon_id: string;
  required_sections: string[];
  title_i18n_key: string;
  links: PlusNoticeLink[];
}[] = [
  {
    addon_id: "email_plus",
    required_sections: ["email_plus_sync", "email_plus_reply_to", "email_plus_outbound_rules"],
    title_i18n_key: "plus.notice.email_plus_config_required.title",
    links: [
      { label_i18n_key: "plus.notice.open_email_settings", route: "/settings/integrations/email" },
    ],
  },
  {
    addon_id: "templates_plus",
    required_sections: ["templates_plus_rendering", "templates_plus_print_check"],
    title_i18n_key: "plus.notice.templates_plus_config_required.title",
    links: [
      { label_i18n_key: "plus.notice.open_templates_rendering", route: "/settings/templates/rendering" },
      { label_i18n_key: "plus.notice.open_templates_print_check", route: "/settings/templates/print-check" },
    ],
  },
  {
    addon_id: "self_hosted_enterprise",
    required_sections: ["selfhost_mode", "selfhost_db_config"],
    title_i18n_key: "plus.notice.selfhost_config_required.title",
    links: [
      { label_i18n_key: "plus.notice.open_data_hosting_mode", route: "/settings/data-hosting/mode" },
      { label_i18n_key: "plus.notice.open_data_hosting_db", route: "/settings/data-hosting/database" },
    ],
  },
];

export function getPlusNotices(
  entitlements: Entitlement[],
  completionStates: CompletionState[]
): PlusNotice[] {
  const notices: PlusNotice[] = [];
  const activeStatuses = ["active", "trial", "grace_retry"];

  for (const rule of NOTICE_RULES) {
    const ent = entitlements.find(
      (e) => e.addon_id === rule.addon_id && activeStatuses.includes(e.status)
    );
    if (!ent) continue;

    const incompleteSections = rule.required_sections.filter((sectionId) => {
      const state = completionStates.find(
        (s) => s.addon_id === rule.addon_id && s.section_id === sectionId
      );
      return !state?.completed;
    });

    if (incompleteSections.length > 0) {
      notices.push({
        id: `notice_${rule.addon_id}`,
        severity: "warning",
        title_i18n_key: rule.title_i18n_key,
        links: rule.links,
      });
    }
  }

  return notices;
}

export function getRequiredSectionsForAddon(addonId: string): readonly string[] {
  return getSectionsForAddon(addonId);
}
