"use client";

import { useI18n } from "@/i18n/I18nProvider";
import type { LegalRuntimeHealthItem } from "@/lib/legal/actions";

type Props = {
  items: LegalRuntimeHealthItem[];
};

export function LegalRuntimeHealthAdminClient({ items }: Props) {
  const { t } = useI18n();

  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-6">
        <p className="text-[var(--status-ok-fg)]">✓ {t("legal.settings.adminUi.noHealthIssues")}</p>
      </div>
    );
  }

  const critical = items.filter((i) => i.severity === "critical");
  const warning = items.filter((i) => i.severity === "warning");
  const info = items.filter((i) => i.severity === "info");

  return (
    <div className="space-y-4">
      {critical.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-medium text-[var(--status-bad-fg)]">
            Critical ({critical.length})
          </h3>
          <ul className="space-y-1">
            {critical.map((item, idx) => (
              <li
                key={idx}
                className="rounded bg-[var(--status-bad-bg)] p-2 text-sm dark:text-[var(--status-bad-fg)]"
              >
                {item.tenantId && <span className="font-mono text-xs">{item.tenantId.slice(0, 8)}… </span>}
                {item.jurisdictionCode && <span>{item.jurisdictionCode} </span>}
                <span className="font-medium">{item.checkKey}:</span> {item.message}
              </li>
            ))}
          </ul>
        </div>
      )}
      {warning.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-medium text-[var(--status-warn-fg)]">
            Warning ({warning.length})
          </h3>
          <ul className="space-y-1">
            {warning.map((item, idx) => (
              <li
                key={idx}
                className="rounded bg-[var(--status-warn-bg)] p-2 text-sm dark:text-[var(--status-warn-fg)]"
              >
                {item.tenantId && <span className="font-mono text-xs">{item.tenantId.slice(0, 8)}… </span>}
                {item.jurisdictionCode && <span>{item.jurisdictionCode} </span>}
                <span className="font-medium">{item.checkKey}:</span> {item.message}
              </li>
            ))}
          </ul>
        </div>
      )}
      {info.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-medium text-[var(--shell-text-secondary)]">
            Info ({info.length})
          </h3>
          <ul className="space-y-1">
            {info.map((item, idx) => (
              <li
                key={idx}
                className="rounded bg-[var(--color-neutral-100)] p-2 text-sm dark:text-gray-300"
              >
                {item.tenantId && <span className="font-mono text-xs">{item.tenantId.slice(0, 8)}… </span>}
                {item.jurisdictionCode && <span>{item.jurisdictionCode} </span>}
                <span className="font-medium">{item.checkKey}:</span> {item.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
