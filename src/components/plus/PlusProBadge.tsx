"use client";

import { useI18n } from "@/i18n/I18nProvider";

/**
 * P3-04: Pro/Plus badge - field/section level only, visible until completed.
 * Spec: plus_badges_field_level_only, visible_until_completed
 */
export function PlusProBadge() {
  const { t } = useI18n();
  return (
    <span className="ui-status ui-status--info ml-2">
      {t("plus.badge.pro")}
    </span>
  );
}
