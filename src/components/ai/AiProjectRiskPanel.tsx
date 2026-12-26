"use client";
import { Button } from "@/components/ui/button";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { generateProjectRiskSummary } from "@/lib/ai/generate-project-risk-summary";
import { useT } from "@/i18n/useT";
import { AiDraftReviewList } from "./AiDraftReviewList";
import type { AiDraftView } from "./ai-draft-view";

const ERROR_KEYS = [
  "forbidden",
  "ai_disabled_for_tenant",
  "no_overdue_milestones",
  "llm_disabled",
  "llm_not_internal_host",
  "llm_timeout",
  "llm_network",
] as const;

export function AiProjectRiskPanel({ drafts }: { drafts: AiDraftView[] }) {
  const t = useT();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [draftsState, setDraftsState] = useState(drafts);

  useEffect(() => {
    setDraftsState(drafts);
  }, [drafts]);

  function resolveError(code: string) {
    if ((ERROR_KEYS as readonly string[]).includes(code)) {
      return t(`dashboard.aiAssistant.projectRisk.errors.${code}`);
    }
    return t("dashboard.aiAssistant.shared.errorPrefix", { error: code });
  }

  async function generate() {
    setMessage(null);
    setIsError(false);
    setPending(true);
    try {
      const res = await generateProjectRiskSummary();
      if (!res.ok) {
        setIsError(true);
        setMessage(resolveError(res.error));
        return;
      }
      setDraftsState((prev) => [res.draft, ...prev.filter((d) => d.id !== res.draft.id)]);
      setMessage(t("dashboard.aiAssistant.shared.draftCreated"));
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{t("dashboard.aiAssistant.projectRisk.title")}</h2>
          <p className="text-sm text-[var(--shell-text-secondary)]">
            {t("dashboard.aiAssistant.projectRisk.description")}
          </p>
        </div>
        <Button variant="default" size="sm" type="button" disabled={pending} onClick={() => void generate()}>
          {pending ? t("dashboard.aiAssistant.projectRisk.generating") : t("dashboard.aiAssistant.projectRisk.generate")}
        </Button>
      </div>

      {pending ? (
        <p className="text-sm text-[var(--shell-text-secondary)]" aria-live="polite">
          {t("dashboard.aiAssistant.projectRisk.generating")}
        </p>
      ) : null}

      {message ? (
        <p className={`text-sm ${isError ? "text-[var(--status-bad-fg)]" : "text-[var(--status-ok-fg)]"}`}>
          {message}
        </p>
      ) : null}

      {pending && draftsState.length === 0 ? null : <AiDraftReviewList drafts={draftsState} />}
    </div>
  );
}
