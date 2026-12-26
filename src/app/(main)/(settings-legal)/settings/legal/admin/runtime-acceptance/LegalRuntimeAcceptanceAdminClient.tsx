"use client";

import { useI18n } from "@/i18n/I18nProvider";
import type { TenantAcceptanceBacklogItem } from "@/lib/legal/actions";

const ENFORCEMENT_KEYS: Record<string, string> = {
  notice_only: "legal.settings.enforcementModeNoticeOnly",
  soft_block: "legal.settings.enforcementModeSoftBlock",
  hard_block: "legal.settings.enforcementModeHardBlock",
};

type Props = {
  items: TenantAcceptanceBacklogItem[];
};

export function LegalRuntimeAcceptanceAdminClient({ items }: Props) {
  const { t } = useI18n();

  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-6">
        <p className="text-[var(--shell-text-secondary)]">{t("common.noData")}</p>
        <p className="mt-2 text-sm text-[var(--shell-text-muted)]">
          {t("legal.settings.adminUi.noRuntimeAcceptanceConfig")}
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-[var(--shell-border-subtle)]">
            <th className="py-2 text-left font-medium">{t("legal.settings.runtimeAssignments")}</th>
            <th className="py-2 text-left font-medium">Jurisdiction</th>
            <th className="py-2 text-left font-medium">Document</th>
            <th className="py-2 text-left font-medium">{t("legal.settings.enforcementMode")}</th>
            <th className="py-2 text-right font-medium">{t("legal.settings.usersPendingAcceptance")}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={`${item.tenantId}-${item.jurisdictionCode}-${item.documentKind}`} className="border-b border-[var(--shell-border-subtle)]">
              <td className="py-2 font-mono text-xs">{item.tenantId.slice(0, 8)}…</td>
              <td className="py-2">{item.jurisdictionCode}</td>
              <td className="py-2">{item.documentKind}</td>
              <td className="py-2">{t(ENFORCEMENT_KEYS[item.enforcementMode] ?? item.enforcementMode)}</td>
              <td className="py-2 text-right">{item.usersPendingAcceptance}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
