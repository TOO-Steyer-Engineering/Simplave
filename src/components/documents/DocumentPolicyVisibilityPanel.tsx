"use client";

import { useT } from "@/i18n/useT";
import type { DocumentPolicyVisibilityItem } from "@/lib/documents/document-compliance-types";
import { resolveDocumentI18nKey } from "@/lib/documents/resolve-document-i18n-key";

export type DocumentPolicyVisibilityPanelProps = {
  items: DocumentPolicyVisibilityItem[];
  labels?: {
    title?: string;
    domainLabels?: Record<string, string>;
    ruleLabels?: Record<string, string>;
    statusLabels?: Record<string, string>;
  };
};

export function DocumentPolicyVisibilityPanel({
  items,
  labels,
}: DocumentPolicyVisibilityPanelProps) {
  const t = useT();
  if (items.length === 0) return null;

  return (
    <div className="ui-section overflow-hidden">
      <div className="px-4 py-3 bg-[var(--color-neutral-100)] border-b">
        <span className="text-sm font-medium text-[var(--shell-text-secondary)]">
          {labels?.title ?? resolveDocumentI18nKey(t, "documentPolicyVisibility.title")}
        </span>
      </div>
      <ul className="divide-y divide-[var(--shell-border-subtle)]">
        {items.map((item, idx) => (
          <li key={`${item.ruleCode}-${idx}`} className="px-4 py-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className={`inline-block w-2 h-2 rounded-full ${
                item.applies ? "bg-company-primary" : "bg-[var(--color-neutral-300)]"
              }`} />
              <span className="text-sm text-[var(--shell-text-secondary)]">
                {labels?.ruleLabels?.[item.ruleCode] ?? resolveDocumentI18nKey(t, item.labelKey)}
              </span>
              <span className="text-xs text-[var(--shell-text-muted)]">
                ({labels?.domainLabels?.[item.domain] ?? resolveDocumentI18nKey(t, `complianceDomains.${item.domain}`)})
              </span>
            </div>
            <span className={`text-xs px-2 py-0.5 rounded-full ${
              item.applies
                ? "bg-[var(--theme-badge-soft-bg)] text-company-primary dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_22%,transparent)] dark:text-[var(--theme-badge-soft-text)]"
                : "bg-[var(--color-neutral-100)] text-[var(--shell-text-muted)]"
            }`}>
              {labels?.statusLabels?.[item.statusLabelKey] ?? resolveDocumentI18nKey(t, item.statusLabelKey)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
