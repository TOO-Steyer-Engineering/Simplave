"use client";

import { useT } from "@/i18n/useT";
import type { DocumentNotificationEvent } from "@/lib/documents/document-notification-types";
import { resolveDocumentI18nKey } from "@/lib/documents/resolve-document-i18n-key";

export type DocumentNotificationsPanelLabels = {
  title: string;
  empty: string;
  columns: { kind: string; severity: string; channel: string; title: string; status: string };
  severityLabels: Record<string, string>;
  channelLabels: Record<string, string>;
  kindLabels: Record<string, string>;
  deliveryLabels: Record<string, string>;
};

type Props = {
  notifications: DocumentNotificationEvent[];
  labels: DocumentNotificationsPanelLabels;
};

export function DocumentNotificationsPanel({ notifications, labels }: Props) {
  const t = useT();
  if (notifications.length === 0) {
    return (
      <div className="rounded-lg border bg-card p-4 space-y-2">
        <h3 className="text-sm font-semibold">{labels.title}</h3>
        <p className="text-sm text-muted-foreground">{labels.empty}</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border bg-card p-4 space-y-3">
      <h3 className="text-sm font-semibold">{labels.title}</h3>
      <div className="max-h-48 overflow-y-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-muted-foreground text-xs">
              <th className="pb-1 pr-2">{labels.columns.kind}</th>
              <th className="pb-1 pr-2">{labels.columns.severity}</th>
              <th className="pb-1 pr-2">{labels.columns.channel}</th>
              <th className="pb-1 pr-2">{labels.columns.title}</th>
              <th className="pb-1">{labels.columns.status}</th>
            </tr>
          </thead>
          <tbody>
            {notifications.map((n) => (
              <tr key={n.id} className="border-b last:border-0">
                <td className="py-1 pr-2 text-xs">{labels.kindLabels[n.kind] ?? n.kind}</td>
                <td className="py-1 pr-2">
                  <span className={
                    n.severity === "critical" ? "text-destructive text-xs font-semibold"
                      : n.severity === "high" ? "text-destructive text-xs"
                        : n.severity === "medium" ? "text-[var(--status-warn-fg)] text-xs"
                          : "text-muted-foreground text-xs"
                  }>
                    {labels.severityLabels[n.severity] ?? n.severity}
                  </span>
                </td>
                <td className="py-1 pr-2 text-xs">{labels.channelLabels[n.channel] ?? n.channel}</td>
                <td className="py-1 pr-2 text-xs">{resolveDocumentI18nKey(t, n.titleKey)}</td>
                <td className="py-1 text-xs">{labels.deliveryLabels[n.deliveryStatus] ?? n.deliveryStatus}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
