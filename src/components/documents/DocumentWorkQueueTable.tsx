"use client";

import Link from "next/link";
import type { DocumentWorkItem } from "@/lib/documents/document-work-queue-types";

export type DocumentWorkQueueTableLabels = {
  columns: { document: string; kind: string; severity: string; priority: string; source: string; exception: string; status: string };
  empty: string;
  kindLabels: Record<string, string>;
  severityLabels: Record<string, string>;
  priorityLabels: Record<string, string>;
  sourceLabels: Record<string, string>;
  exceptionLabels: Record<string, string>;
  statusLabels: Record<string, string>;
};

type Props = {
  items: DocumentWorkItem[];
  labels: DocumentWorkQueueTableLabels;
};

export function DocumentWorkQueueTable({ items, labels }: Props) {
  if (items.length === 0) {
    return <p className="text-sm text-muted-foreground p-4">{labels.empty}</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-muted-foreground text-xs">
            <th className="pb-1 pr-2">{labels.columns.document}</th>
            <th className="pb-1 pr-2">{labels.columns.kind}</th>
            <th className="pb-1 pr-2">{labels.columns.severity}</th>
            <th className="pb-1 pr-2">{labels.columns.priority}</th>
            <th className="pb-1 pr-2">{labels.columns.source}</th>
            <th className="pb-1 pr-2">{labels.columns.exception}</th>
            <th className="pb-1">{labels.columns.status}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className="border-b last:border-0">
              <td className="py-1 pr-2 text-xs">
                <Link href={item.link.href} className="text-company-primary hover:underline">
                  {item.documentLabel}
                </Link>
              </td>
              <td className="py-1 pr-2 text-xs">{labels.kindLabels[item.kind] ?? item.kind}</td>
              <td className="py-1 pr-2 text-xs">
                <span className={item.severity === "critical" ? "text-destructive font-semibold" : item.severity === "high" ? "text-destructive" : ""}>{labels.severityLabels[item.severity] ?? item.severity}</span>
              </td>
              <td className="py-1 pr-2 text-xs">{labels.priorityLabels[item.priority] ?? item.priority}</td>
              <td className="py-1 pr-2 text-xs">{labels.sourceLabels[item.sourceDomain] ?? item.sourceDomain}</td>
              <td className="py-1 pr-2 text-xs">{item.exceptionCategory !== "none" ? (labels.exceptionLabels[item.exceptionCategory] ?? item.exceptionCategory) : "–"}</td>
              <td className="py-1 text-xs">{labels.statusLabels[item.status] ?? item.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
