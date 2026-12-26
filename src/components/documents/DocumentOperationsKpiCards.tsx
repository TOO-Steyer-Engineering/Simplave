"use client";

import Link from "next/link";
import type { DocumentOperationsKpiCard } from "@/lib/documents/document-operations-cockpit-types";

type Props = { kpis: DocumentOperationsKpiCard[]; labels: Record<string, string> };

export function DocumentOperationsKpiCards({ kpis, labels }: Props) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      {kpis.map((kpi) => {
        const colorClass = kpi.severity === "critical" ? "border-destructive/50 text-destructive" : kpi.severity === "warning" ? "border-[var(--status-warn)]/50 text-[var(--status-warn-fg)]" : kpi.severity === "success" ? "border-[var(--status-ok)]/50 text-[var(--status-ok-fg)]" : "border-border";
        const content = (
          <div className={`rounded-lg border-2 bg-card p-3 space-y-1 ${colorClass}`}>
            <div className="text-xs text-muted-foreground">{labels[kpi.metricCode] ?? kpi.titleKey}</div>
            <div className="text-2xl font-bold">{kpi.value}</div>
          </div>
        );
        return kpi.linkHref ? <Link key={kpi.metricCode} href={kpi.linkHref}>{content}</Link> : <div key={kpi.metricCode}>{content}</div>;
      })}
    </div>
  );
}
