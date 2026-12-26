"use client";

import { useState } from "react";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { runOperationsRuleIntegrityCheck } from "@/app/(main)/dashboard/finance/_actions/document-operations-rules-console";
import type { RuleListRowViewModel } from "@/lib/documents/document-operations-rules-console-view-model";
import type { RulesConsoleSummary } from "@/lib/documents/document-operations-rules-console-types";
import { buttonClasses } from "@/components/ui/button-classes";

export type DocumentOperationsRulesConsolePanelLabels = {
  title: string;
  domain: string;
  code: string;
  status: string;
  runIntegrityCheck: string;
  recentChanges: string;
  empty: string;
  domainLabels: Record<string, string>;
};

type Props = {
  rules: RuleListRowViewModel[];
  summary: RulesConsoleSummary;
  changeLog: Array<{ id: string; ruleDomain: string; changeType: string; changedAt: string }>;
  labels: DocumentOperationsRulesConsolePanelLabels;
};

export function DocumentOperationsRulesConsolePanel({ rules, summary, changeLog, labels }: Props) {
  const fmt = useRegionalFormatters();
  const [running, setRunning] = useState(false);

  const handleRunIntegrity = async () => {
    setRunning(true);
    await runOperationsRuleIntegrityCheck();
    setRunning(false);
    window.location.reload();
  };

  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
        <button
          type="button"
          onClick={handleRunIntegrity}
          disabled={running}
          className={buttonClasses({ variant: "secondary", size: "sm" })}
        >
          {labels.runIntegrityCheck}
        </button>
      </div>

      {summary.issueCount > 0 && (
        <div className="ui-status ui-status--warn mt-2">
          {summary.issueCount} {labels.domain} issues
        </div>
      )}

      {rules.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <div className="mt-3 space-y-2">
          <div className="text-xs font-medium text-[var(--shell-text-secondary)]">{labels.domain}</div>
          <ul className="space-y-1 max-h-48 overflow-y-auto">
            {rules.slice(0, 20).map((r) => (
              <li key={r.id} className="flex items-center gap-2 rounded-lg border border-[var(--shell-border-subtle)] p-2 bg-white text-xs">
                <span className="font-medium">{r.code}</span>
                <span className="text-muted-foreground">{labels.domainLabels[r.domain] ?? r.domain}</span>
                <span className={`px-1.5 py-0.5 rounded ${r.status === "active" ? "bg-[var(--status-ok-bg)]" : "bg-[var(--color-neutral-100)]"}`}>{r.status}</span>
              </li>
            ))}
          </ul>
          {changeLog.length > 0 && (
            <div className="mt-3">
              <div className="text-xs font-medium text-[var(--shell-text-secondary)]">{labels.recentChanges}</div>
              <ul className="space-y-1 mt-1">
                {changeLog.slice(0, 5).map((c) => (
                  <li key={c.id} className="text-xs text-muted-foreground">
                    {c.ruleDomain} · {c.changeType} · {fmt.dateTime(c.changedAt)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
