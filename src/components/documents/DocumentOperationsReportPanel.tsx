"use client";

import Link from "next/link";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type { ReportPanelViewModel } from "@/lib/documents/document-ops-reporting-view-model";

export type DocumentOperationsReportPanelLabels = {
  title: string;
  generatedAt: string;
  openEscalations: string;
  openMajorIncidents: string;
  approvalBacklog: string;
  overdueReviewActions: string;
  bottlenecks: string;
  integrityWarnings: string;
  empty: string;
  kpiLabels: Record<string, string>;
  integrityLabels: Record<string, string>;
};

type Props = {
  viewModel: ReportPanelViewModel;
  labels: DocumentOperationsReportPanelLabels;
};

export function DocumentOperationsReportPanel({ viewModel, labels }: Props) {
  const fmt = useRegionalFormatters();
  const hasData =
    viewModel.kpis.some((k) => k.value > 0) ||
    viewModel.openEscalations > 0 ||
    viewModel.openMajorIncidents > 0 ||
    viewModel.approvalBacklog > 0 ||
    viewModel.overdueReviewActions > 0 ||
    viewModel.bottlenecks.length > 0 ||
    viewModel.integrityWarnings.length > 0;

  if (!hasData) {
    return (
      <section className="rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold mb-2">{labels.title}</h3>
        <p className="text-xs text-muted-foreground">{labels.empty}</p>
      </section>
    );
  }

  return (
    <section className="rounded-lg border bg-card p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{labels.title}</h3>
        <span className="text-[10px] text-muted-foreground">
          {labels.generatedAt}: {fmt.dateTime(viewModel.generatedAt)}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {viewModel.kpis.map((k) => (
          <div key={k.code} className="rounded-lg border border-[var(--shell-border-subtle)] p-2">
            <div className="text-[10px] text-muted-foreground">{labels.kpiLabels[k.code] ?? k.titleKey}</div>
            <div className="text-sm font-semibold">{k.value}</div>
            {k.linkHref && (
              <Link href={k.linkHref} className="text-[10px] ui-link mt-0.5 block">
                →
              </Link>
            )}
          </div>
        ))}
      </div>

      {(viewModel.openEscalations > 0 || viewModel.openMajorIncidents > 0 || viewModel.approvalBacklog > 0 || viewModel.overdueReviewActions > 0) && (
        <div className="space-y-1">
          <h4 className="text-xs font-semibold">{labels.openEscalations}</h4>
          <ul className="text-xs space-y-0.5">
            {viewModel.openEscalations > 0 && <li>{labels.openEscalations}: {viewModel.openEscalations}</li>}
            {viewModel.openMajorIncidents > 0 && <li>{labels.openMajorIncidents}: {viewModel.openMajorIncidents}</li>}
            {viewModel.approvalBacklog > 0 && <li>{labels.approvalBacklog}: {viewModel.approvalBacklog}</li>}
            {viewModel.overdueReviewActions > 0 && <li>{labels.overdueReviewActions}: {viewModel.overdueReviewActions}</li>}
          </ul>
        </div>
      )}

      {viewModel.bottlenecks.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold mb-1">{labels.bottlenecks}</h4>
          <ul className="space-y-1">
            {viewModel.bottlenecks.map((b, i) => (
              <li key={i} className="rounded-lg border border-[var(--shell-border-subtle)] p-2 text-xs">
                <Link href={b.detailHref ?? "#"} className="font-medium hover:underline">{b.documentType}/{b.documentId}</Link>
                <p className="text-muted-foreground mt-0.5">{b.description}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {viewModel.integrityWarnings.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold mb-1">{labels.integrityWarnings}</h4>
          <ul className="space-y-1">
            {viewModel.integrityWarnings.map((w) => (
              <li key={w.kind} className="rounded-lg border border-[var(--shell-border-subtle)] p-2 text-xs flex items-center justify-between">
                <span>{labels.integrityLabels[w.kind] ?? w.titleKey}</span>
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                  w.severity === "critical" ? "ui-status ui-status--bad" :
                  w.severity === "warning" ? "ui-status ui-status--warn" :
                  "bg-[var(--theme-badge-soft-bg)] text-company-primary"
                }`}>{w.count}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
