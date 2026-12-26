import type { ComposePrefill } from "@/components/mail/ComposeDialog";
import type {
  MailHandoffKind,
  MailHandoffPrepareInput,
  MailHandoffPrepareResult,
} from "./mail-prefill-types";

export type MailHandoffPrepareApiResponse =
  | ({ ok: true } & MailHandoffPrepareResult)
  | { ok: false; error: string };

export type MailHandoffAcceptInput = {
  kind: MailHandoffKind;
  customerId: string;
  draftId?: string;
  taskId?: string;
};

export type MailHandoffAcceptApiResponse = { ok: true } | { ok: false; error: string };

export async function fetchMailHandoffPrepare(
  input: MailHandoffPrepareInput,
  signal?: AbortSignal,
): Promise<MailHandoffPrepareApiResponse> {
  const res = await fetch("/api/ai/mail-handoff/prepare", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal,
  });
  return (await res.json()) as MailHandoffPrepareApiResponse;
}

export function prefillToCompose(
  prefill: MailHandoffPrepareResult["prefill"],
): ComposePrefill {
  return {
    to: prefill.to,
    subject: prefill.subject,
    bodyHtml: prefill.bodyHtml,
    bodyText: prefill.bodyText,
    entityLink: prefill.entityLink,
    recipientHints: prefill.recipientHints,
    ccSuggestions: prefill.ccSuggestions,
    aiDraftId: prefill.aiDraftId,
  };
}

export async function acceptMailHandoff(
  input: MailHandoffAcceptInput,
  signal?: AbortSignal,
): Promise<MailHandoffAcceptApiResponse> {
  const res = await fetch("/api/ai/mail-handoff/accept", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal,
  });
  return (await res.json()) as MailHandoffAcceptApiResponse;
}
