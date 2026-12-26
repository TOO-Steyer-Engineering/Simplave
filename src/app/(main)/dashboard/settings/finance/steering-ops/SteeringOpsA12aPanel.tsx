"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import {
  steeringOpsA12aRequeueRetryableFailedAction,
  steeringOpsA12aRequeueStubbedAction,
  steeringOpsA12aRunDigestAction,
  steeringOpsA12aRunOutboxAction,
  type SteeringOpsA12aFormState,
} from "./actions";

function PendingLabel(props: { idle: string; busy: string }) {
  const { pending } = useFormStatus();
  return <>{pending ? props.busy : props.idle}</>;
}

function ResultLine(props: { state: SteeringOpsA12aFormState }) {
  if (!props.state) return null;
  const cls = props.state.ok ? "text-[var(--status-ok-fg)]" : "text-[var(--status-bad-fg)]";
  return <p className={`mt-2 text-sm ${cls}`}>{props.state.message}</p>;
}

export type SteeringOpsA12aPanelLabels = {
  sectionTitle: string;
  sectionIntro: string;
  runOutbox: string;
  runDigest: string;
  requeueFailed: string;
  requeueStubbed: string;
  pending: string;
  cronHint: string;
};

export function FinanceSteeringA12aOpsPanel(props: { labels: SteeringOpsA12aPanelLabels }) {
  const [outboxState, outboxAction] = useActionState(steeringOpsA12aRunOutboxAction, null);
  const [digestState, digestAction] = useActionState(steeringOpsA12aRunDigestAction, null);
  const [requeueState, requeueAction] = useActionState(steeringOpsA12aRequeueRetryableFailedAction, null);
  const [stubState, stubAction] = useActionState(steeringOpsA12aRequeueStubbedAction, null);

  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] p-4">
      <h2 className="text-sm font-semibold">{props.labels.sectionTitle}</h2>
      <p className="mt-1 text-sm text-[var(--shell-text-secondary)]">{props.labels.sectionIntro}</p>
      <p className="mt-2 text-xs text-[var(--shell-text-muted)]">{props.labels.cronHint}</p>

      <div className="mt-4 flex flex-wrap gap-2">
        <form action={outboxAction}>
          <Button type="submit" variant="outline" size="sm">
            <PendingLabel idle={props.labels.runOutbox} busy={props.labels.pending} />
          </Button>
        </form>
        <form action={digestAction}>
          <Button type="submit" variant="outline" size="sm">
            <PendingLabel idle={props.labels.runDigest} busy={props.labels.pending} />
          </Button>
        </form>
        <form action={requeueAction}>
          <Button type="submit" variant="outline" size="sm">
            <PendingLabel idle={props.labels.requeueFailed} busy={props.labels.pending} />
          </Button>
        </form>
        <form action={stubAction}>
          <Button type="submit" variant="outline" size="sm">
            <PendingLabel idle={props.labels.requeueStubbed} busy={props.labels.pending} />
          </Button>
        </form>
      </div>

      <ResultLine state={outboxState} />
      <ResultLine state={digestState} />
      <ResultLine state={requeueState} />
      <ResultLine state={stubState} />
    </section>
  );
}
