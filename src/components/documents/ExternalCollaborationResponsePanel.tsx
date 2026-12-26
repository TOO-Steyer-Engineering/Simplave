"use client";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";

import { useState, useTransition } from "react";
import { submitExternalSessionResponse, uploadExternalSessionEvidence } from "@/app/(main)/dashboard/finance/_actions/document-operations-external";
import type { ExternalResponsePanelViewModel } from "@/lib/documents/document-operations-external-view-model";
import type { ExternalAllowedAction } from "@/lib/documents/document-operations-external-types";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";

export type ExternalCollaborationResponsePanelLabels = {
  title: string;
  limitedAccess: string;
  provideNote: string;
  uploadEvidence: string;
  confirmRequest: string;
  submit: string;
  success: string;
  error: string;
  expired: string;
  revoked: string;
  closed: string;
  notFound: string;
};

type Props = {
  viewModel: ExternalResponsePanelViewModel | null;
  sessionCode: string;
  labels: ExternalCollaborationResponsePanelLabels;
  onSuccess?: () => void;
};

export function ExternalCollaborationResponsePanel({ viewModel, sessionCode, labels, onSuccess }: Props) {
  const [note, setNote] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [attachmentRef, setAttachmentRef] = useState("");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [, startTransition] = useTransition();

  if (!viewModel) {
    return (
      <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] p-6 max-w-md mx-auto">
        <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
        <p className="text-xs text-muted-foreground mt-2">{labels.notFound}</p>
      </section>
    );
  }

  if (viewModel.reasonKey && !viewModel.canSubmit) {
    const reasonText =
      viewModel.reasonKey.includes("expired") ? labels.expired :
      viewModel.reasonKey.includes("revoked") ? labels.revoked :
      viewModel.reasonKey.includes("closed") ? labels.closed : labels.notFound;
    return (
      <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] p-6 max-w-md mx-auto">
        <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
        <p className="text-xs text-muted-foreground mt-2">{reasonText}</p>
      </section>
    );
  }

  const handleSubmitNote = () => {
    startTransition(async () => {
      const res = await submitExternalSessionResponse(sessionCode, { note: note || undefined, confirmed });
      if (res.success) {
        setMessage({ type: "success", text: labels.success });
        onSuccess?.();
      } else {
        setMessage({ type: "error", text: res.error ?? labels.error });
      }
    });
  };

  const handleUploadEvidence = () => {
    if (!attachmentRef.trim()) {
      setMessage({ type: "error", text: labels.error });
      return;
    }
    startTransition(async () => {
      const res = await uploadExternalSessionEvidence(sessionCode, { attachmentReference: attachmentRef.trim(), noteText: note || null });
      if (res.success) {
        setMessage({ type: "success", text: labels.success });
        setAttachmentRef("");
        onSuccess?.();
      } else {
        setMessage({ type: "error", text: res.error ?? labels.error });
      }
    });
  };

  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] p-6 max-w-md mx-auto">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
      <p className="text-[10px] text-[var(--shell-text-secondary)] mt-1 mb-4">{labels.limitedAccess}</p>

      {message && (
        <div className={`mb-3 px-3 py-2 rounded text-xs ${message.type === "success" ? "ui-status ui-status--ok" : "ui-status ui-status--bad"}`}>
          {message.text}
        </div>
      )}

      {viewModel.allowedActions.includes("provide_note") && (
        <div className="mb-3">
          <label className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">{labels.provideNote}</label>
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full rounded-lg border border-[var(--shell-border-subtle)] px-2 py-1.5 text-xs"
            rows={3}
            placeholder="Your response..."
          />
        </div>
      )}

      {viewModel.allowedActions.includes("confirm_request") && (
        <div className="mb-3">
          <label className="flex items-center gap-2 text-xs">
            <Checkbox checked={confirmed} onCheckedChange={(checked) => setConfirmed(Boolean(checked))}     />
            {labels.confirmRequest}
          </label>
        </div>
      )}

      {viewModel.allowedActions.includes("upload_evidence") && (
        <div className="mb-3">
          <label className="block text-xs font-medium text-[var(--shell-text-secondary)] mb-1">{labels.uploadEvidence}</label>
          <input
            type="text"
            value={attachmentRef}
            onChange={(e) => setAttachmentRef(e.target.value)}
            className="w-full rounded-lg border border-[var(--shell-border-subtle)] px-2 py-1.5 text-xs"
            placeholder="Attachment reference or URL"
          />
        </div>
      )}

      {viewModel.canSubmit && (
        <div className="flex gap-2">
          {(viewModel.allowedActions.includes("provide_note") || viewModel.allowedActions.includes("confirm_request")) && (
            <Button variant="default" size="sm" className=".5" type="button" onClick={handleSubmitNote}>
              {labels.submit}
            </Button>
          )}
          {viewModel.allowedActions.includes("upload_evidence") && (
            <Button variant="outline" size="sm" type="button" onClick={handleUploadEvidence} className={buttonClasses({ variant: "secondary", size: "sm" })}>
              {labels.uploadEvidence}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
