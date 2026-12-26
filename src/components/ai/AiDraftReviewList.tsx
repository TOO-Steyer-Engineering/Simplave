"use client";

import { Button } from "@/components/ui/button";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { reviewAiDraft } from "@/lib/ai/review-actions";
import { parseDunningDraftOutput } from "@/lib/ai/parse-dunning-draft";
import { useT } from "@/i18n/useT";
import { MailHandoffCard } from "./task/MailHandoffCard";
import type { AiDraftView } from "./ai-draft-view";

const STATUS_CLASS: Record<AiDraftView["status"], string> = {
  pending:
    "ui-status ui-status--warn",
  approved:
    "ui-status ui-status--ok",
  rejected:
    "bg-[var(--color-neutral-100)] text-[var(--shell-text-secondary)] border-[var(--shell-border-subtle)]",
};

export function AiDraftReviewList({
  drafts,
  emptyLabel,
}: {
  drafts: AiDraftView[];
  emptyLabel?: string;
}) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [handoffDraftId, setHandoffDraftId] = useState<string | null>(null);

  const handoffDraft = useMemo(
    () => drafts.find((draft) => draft.id === handoffDraftId) ?? null,
    [drafts, handoffDraftId],
  );

  const handoffPrepareInput = useMemo(() => {
    if (!handoffDraft || handoffDraft.scope !== "dunning" || !handoffDraft.entityId) return null;
    return {
      kind: "dunning" as const,
      customerId: handoffDraft.entityId,
      dunningLevel: handoffDraft.dunningLevel ?? 1,
      draftId: handoffDraft.id,
      customerName: handoffDraft.entityLabel ?? undefined,
    };
  }, [handoffDraft]);

  function decide(draftId: string, decision: "approved" | "rejected") {
    setError(null);
    setBusyId(draftId);
    startTransition(async () => {
      const res = await reviewAiDraft({ draftId, decision });
      setBusyId(null);
      if (!res.ok) {
        setError(t("dashboard.aiAssistant.shared.errorPrefix", { error: res.error }));
        return;
      }
      router.refresh();
    });
  }

  if (drafts.length === 0) {
    return (
      <p className="text-sm text-[var(--shell-text-muted)]">
        {emptyLabel ?? t("dashboard.aiAssistant.drafts.empty")}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {error ? <p className="text-sm text-[var(--status-bad-fg)]">{error}</p> : null}
      {drafts.map((d) => (
        <div key={d.id} className="ui-section p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-xs font-medium ${STATUS_CLASS[d.status]}`}
              >
                {t(`dashboard.aiAssistant.drafts.status.${d.status}`)}
              </span>
              {d.entityLabel ? (
                <span className="text-sm font-medium text-[var(--shell-text-primary)]">
                  {d.entityLabel}
                </span>
              ) : null}
            </div>
            <span className="text-xs text-[var(--shell-text-muted)]">
              {new Date(d.createdAt).toLocaleString()}
              {d.model ? ` · ${d.model}` : ""}
            </span>
          </div>

          <pre className="mt-3 whitespace-pre-wrap break-words rounded bg-[var(--color-neutral-100)] p-3 text-sm text-[var(--shell-text-primary)]">
            {d.scope === "dunning" ? parseDunningDraftOutput(d.output).bodyText : d.output}
          </pre>

          {d.scope === "dunning" && d.entityId ? (
            <div className="mt-3">
              {handoffDraftId === d.id ? null : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pending && busyId === d.id}
                  onClick={() => setHandoffDraftId(d.id)}
                >
                  {t("dashboard.aiAssistant.mailHandoff.title")}
                </Button>
              )}
              {handoffDraftId === d.id && handoffPrepareInput ? (
                <MailHandoffCard
                  prepareInput={handoffPrepareInput}
                  onDecline={() => setHandoffDraftId(null)}
                  onOpened={() => setHandoffDraftId(null)}
                />
              ) : null}
            </div>
          ) : null}

          {d.status === "pending" ? (
            <div className="mt-3 flex gap-2">
              <Button
                type="button"
                variant="default"
                size="sm"
                disabled={pending && busyId === d.id}
                onClick={() => decide(d.id, "approved")}
              >
                {t("dashboard.aiAssistant.drafts.approve")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pending && busyId === d.id}
                onClick={() => decide(d.id, "rejected")}
              >
                {t("dashboard.aiAssistant.drafts.reject")}
              </Button>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
