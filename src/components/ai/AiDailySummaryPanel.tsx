"use client";
import { Button } from "@/components/ui/button";

import { useState, useTransition } from "react";
import { useT } from "@/i18n/useT";
import { generateDailySummary } from "@/lib/ai/generate-daily-summary";

export function AiDailySummaryPanel() {
  const t = useT();
  const [pending, startTransition] = useTransition();
  const [summary, setSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function errorLabel(code: string): string {
    const map: Record<string, string> = {
      forbidden: t("dashboard.dailySummary.errors.forbidden"),
      ai_disabled_for_tenant: t("dashboard.dailySummary.errors.aiDisabledForTenant"),
      no_data: t("dashboard.dailySummary.errors.noData"),
      llm_disabled: t("dashboard.dailySummary.errors.llmDisabled"),
      llm_not_internal_host: t("dashboard.dailySummary.errors.llmNotInternalHost"),
      llm_timeout: t("dashboard.dailySummary.errors.llmTimeout"),
      llm_network: t("dashboard.dailySummary.errors.llmNetwork"),
    };
    return map[code] ?? t("dashboard.dailySummary.errors.generic");
  }

  function generate() {
    setError(null);
    startTransition(async () => {
      const res = await generateDailySummary();
      if (!res.ok) {
        setSummary(null);
        setError(errorLabel(res.error));
        return;
      }
      setSummary(res.text);
    });
  }

  return (
    <div className="ui-section p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{t("dashboard.dailySummary.title")}</h2>
          <p className="text-sm text-[var(--shell-text-secondary)]">
            {t("dashboard.dailySummary.description")}
          </p>
        </div>
        <Button variant="default" size="sm" type="button" disabled={pending} onClick={generate}>
          {pending ? t("dashboard.dailySummary.generating") : t("dashboard.dailySummary.generate")}
        </Button>
      </div>

      {error ? <p className="mt-3 text-sm text-[var(--status-bad-fg)]">{error}</p> : null}

      {summary ? (
        <div className="mt-4 space-y-2">
          <pre className="whitespace-pre-wrap rounded-md bg-[var(--shell-muted-bg)] p-4 text-sm text-[var(--shell-text-primary)]">
            {summary}
          </pre>
          <p className="text-xs text-[var(--shell-text-muted)]">
            {t("dashboard.dailySummary.draftHint")}
          </p>
        </div>
      ) : null}
    </div>
  );
}
