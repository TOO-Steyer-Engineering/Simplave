"use client";

import { useEffect, useState, useTransition } from "react";

import { useMailCompose } from "@/components/mail/MailComposeProvider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import {
  acceptMailHandoff,
  fetchMailHandoffPrepare,
  prefillToCompose,
  type MailHandoffPrepareApiResponse,
} from "@/lib/ai/mail-handoff-client";
import type { MailHandoffPrepareInput, RecipientHint } from "@/lib/ai/mail-prefill-types";

const BODY_EXCERPT_LENGTH = 200;

function hintSourceKey(source: RecipientHint["source"]): string {
  switch (source) {
    case "invoice_email":
      return "dashboard.aiAssistant.mailHandoff.sourceInvoiceEmail";
    case "history":
      return "dashboard.aiAssistant.mailHandoff.sourceHistory";
    case "primary_contact":
      return "dashboard.aiAssistant.mailHandoff.sourcePrimaryContact";
    case "customer_email":
      return "dashboard.aiAssistant.mailHandoff.sourceCustomerEmail";
    default:
      return "dashboard.aiAssistant.mailHandoff.sourceRoleContact";
  }
}

function blockerKey(code: string): string {
  return `dashboard.aiAssistant.mailHandoff.blockers.${code}`;
}

export function MailHandoffCard({
  prepareInput,
  onDecline,
  onOpened,
}: {
  prepareInput: MailHandoffPrepareInput;
  onDecline: () => void;
  onOpened?: () => void;
}) {
  const t = useT();
  const compose = useMailCompose();
  const [opening, startOpenTransition] = useTransition();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MailHandoffPrepareApiResponse | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    void fetchMailHandoffPrepare(prepareInput, controller.signal)
      .then((res) => {
        if (!res.ok) {
          setError(res.error);
          setResult(null);
          return;
        }
        setResult(res);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError("prepare_failed");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [prepareInput]);

  function resolveHintLabel(hint: RecipientHint): string {
    if (hint.source === "role") return hint.label;
    return t(hintSourceKey(hint.source));
  }

  function resolveBlocker(code: string): string {
    const key = blockerKey(code);
    const translated = t(key);
    return translated === key ? code : translated;
  }

  function handleOpen() {
    if (!result || !result.ok || !compose) return;
    startOpenTransition(async () => {
      compose.openCompose(prefillToCompose(result.prefill));
      await acceptMailHandoff({
        kind: prepareInput.kind,
        customerId: prepareInput.customerId,
        draftId: prepareInput.draftId,
      });
      onOpened?.();
    });
  }

  const canOpen = result?.ok === true && result.canOpen && compose != null;
  const prefill = result?.ok === true ? result.prefill : null;
  const bodyExcerpt = prefill?.bodyText
    ? prefill.bodyText.slice(0, BODY_EXCERPT_LENGTH) +
      (prefill.bodyText.length > BODY_EXCERPT_LENGTH ? "…" : "")
    : null;

  return (
    <div className="mt-2 min-w-0 max-w-full rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-3 text-sm">
      <div className="mb-1 font-medium">{t("dashboard.aiAssistant.mailHandoff.title")}</div>
      <p className="mb-3 text-[var(--shell-text-secondary)]">
        {t("dashboard.aiAssistant.mailHandoff.description")}
      </p>

      {loading ? (
        <p className="text-[var(--shell-text-secondary)]">{t("dashboard.aiAssistant.mailHandoff.loading")}</p>
      ) : null}

      {error ? (
        <Alert variant="destructive" className="mb-3">
          <AlertDescription>
            {error === "prepare_failed"
              ? t("dashboard.aiAssistant.mailHandoff.errors.prepareFailed")
              : t("dashboard.aiAssistant.shared.errorPrefix", { error })}
          </AlertDescription>
        </Alert>
      ) : null}

      {result?.ok && result.blockers.length > 0 ? (
        <Alert variant="destructive" className="mb-3">
          <AlertDescription>
            <ul className="list-inside list-disc space-y-0.5">
              {result.blockers.map((blocker) => (
                <li key={blocker}>{resolveBlocker(blocker)}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}

      {prefill ? (
        <dl className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[var(--shell-text-secondary)]">
          <dt className="shrink-0">{t("dashboard.aiAssistant.mailHandoff.subject")}</dt>
          <dd className="min-w-0 break-words text-[var(--shell-text-primary)]">{prefill.subject || "—"}</dd>

          <dt className="shrink-0">{t("dashboard.aiAssistant.mailHandoff.recipients")}</dt>
          <dd className="min-w-0">
            {prefill.to.length > 0 ? (
              <ul className="space-y-1">
                {prefill.to.map((recipient, index) => {
                  const hint = result?.ok ? result.hints[index] : undefined;
                  return (
                    <li
                      key={`${recipient.address}-${index}`}
                      className="min-w-0 break-words text-[var(--shell-text-primary)]"
                    >
                      <span className="break-all">
                        {recipient.name ? `${recipient.name} <${recipient.address}>` : recipient.address}
                      </span>
                      {hint ? (
                        <span className="ml-1 text-xs text-[var(--shell-text-secondary)]">
                          ({resolveHintLabel(hint)})
                        </span>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <span className="break-words text-[var(--shell-text-primary)]">
                {t("dashboard.aiAssistant.mailHandoff.noRecipient")}
              </span>
            )}
          </dd>

          {bodyExcerpt ? (
            <>
              <dt className="shrink-0">{t("dashboard.aiAssistant.mailHandoff.excerpt")}</dt>
              <dd className="min-w-0 break-words whitespace-pre-wrap text-[var(--shell-text-primary)]">
                {bodyExcerpt}
              </dd>
            </>
          ) : null}
        </dl>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--shell-border-subtle)] pt-3">
        <Button
          type="button"
          size="sm"
          disabled={loading || opening || !canOpen}
          onClick={handleOpen}
        >
          {t("dashboard.aiAssistant.mailHandoff.openMail")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={loading || opening}
          onClick={onDecline}
        >
          {t("dashboard.aiAssistant.mailHandoff.later")}
        </Button>
      </div>
    </div>
  );
}
