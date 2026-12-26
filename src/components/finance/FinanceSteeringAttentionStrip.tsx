"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FinanceCollapsiblePanel } from "@/components/finance/FinanceCollapsiblePanel";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { shellInlineLinkClasses } from "@/lib/ui/shell-inline-link-classes";
import type { FinancePanelId } from "@/lib/finance/finance-panel-prefs";
import { useT } from "@/i18n/useT";
import { dismissFinanceSteeringInAppNotification, restoreFinanceSteeringInAppNotifications } from "@/app/(main)/dashboard/finance/_actions/finance-steering-a10-notifications";
import {
  acknowledgeFinanceSteeringWorkflowSignal,
  assignFinanceSteeringWorkflowSignal,
  completeFinanceSteeringWorkflowSignal,
  unassignFinanceSteeringWorkflowSignal,
} from "@/app/(main)/dashboard/finance/_actions/finance-steering-a11b-workflow";
import {
  financeSteeringWorkflowStatusIsTerminal,
  type FinanceSteeringAttentionStripPayloadItem,
} from "@/lib/finance/finance-steering-workflow";

export type FinanceSteeringAttentionStripItem = FinanceSteeringAttentionStripPayloadItem;

export function FinanceSteeringAttentionStrip({
  panelId,
  savedOpen,
  items,
  currentUserId,
  assignableUsers = [],
  canAssignToOthers = false,
  flat = false,
}: {
  panelId: FinancePanelId;
  savedOpen?: boolean | null;
  items: readonly FinanceSteeringAttentionStripItem[];
  currentUserId: string;
  assignableUsers?: readonly { userId: string; displayName: string }[];
  canAssignToOthers?: boolean;
  flat?: boolean;
}) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const [suppressedById, setSuppressedById] = useState<
    Record<string, FinanceSteeringAttentionStripItem>
  >({});
  const [actionErrorById, setActionErrorById] = useState<Record<string, string | undefined>>({});
  const [pickedAssigneeByNotifId, setPickedAssigneeByNotifId] = useState<Record<string, string>>({});
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const mergedItems = useMemo(() => {
    const byId = new Map<string, FinanceSteeringAttentionStripItem>();
    for (const item of items) byId.set(item.id, item);
    for (const [id, item] of Object.entries(suppressedById)) {
      if (!byId.has(id)) byId.set(id, item);
    }
    return [...byId.values()];
  }, [items, suppressedById]);

  const visible = mergedItems.filter((i) => !hidden[i.id]);
  const hiddenItems = mergedItems.filter((i) => hidden[i.id]);
  const hiddenCount = hiddenItems.length;

  const resolveWorkflowErrorMessage = (code: string): string => {
    const specificKey = `finance.steeringA12b.workflowError.${code}`;
    const specific = t(specificKey);
    if (specific !== specificKey) return specific;
    return t("finance.steeringA11b.actionError", { code });
  };

  if (mergedItems.length === 0) return null;

  const peerAssignableUsers = assignableUsers.filter((u) => u.userId !== currentUserId);

  const onDismiss = (id: string) => {
    const item = mergedItems.find((i) => i.id === id);
    startTransition(async () => {
      const res = await dismissFinanceSteeringInAppNotification(id);
      if (res.ok) {
        if (item) {
          setSuppressedById((s) => ({ ...s, [id]: item }));
        }
        setHidden((h) => ({ ...h, [id]: true }));
        router.refresh();
      }
    });
  };

  const onRestoreHidden = () => {
    const ids = hiddenItems.map((i) => i.id);
    if (ids.length === 0) return;
    setRestoreError(null);
    startTransition(async () => {
      const res = await restoreFinanceSteeringInAppNotifications(ids);
      if (!res.ok) {
        setRestoreError(res.error ?? "error");
        return;
      }
      setHidden((h) => {
        const next = { ...h };
        for (const id of ids) delete next[id];
        return next;
      });
      setSuppressedById((s) => {
        const next = { ...s };
        for (const id of ids) delete next[id];
        return next;
      });
      router.refresh();
    });
  };

  const runWorkflow = async (
    notificationId: string,
    fn: () => Promise<{ ok: boolean; error?: string }>
  ) => {
    setActionErrorById((m) => ({ ...m, [notificationId]: undefined }));
    const res = await fn();
    if (!res.ok) {
      setActionErrorById((m) => ({
        ...m,
        [notificationId]: res.error ?? "error",
      }));
      return;
    }
    router.refresh();
  };

  const title = t("finance.steeringA10.attentionStrip.title");
  const intro = t("finance.steeringA10.attentionStrip.intro");

  const body = (
    <>
      {visible.length === 0 ? (
        <p className="text-xs ui-text-muted" role="status">
          {t("finance.steeringA10.attentionStrip.allHiddenHint")}
        </p>
      ) : (
        <ul className="space-y-2">
        {visible.map((n) => {
          const terminal = financeSteeringWorkflowStatusIsTerminal(n.workflowStatus ?? undefined);
          const statusKey =
            n.workflowStatus === null
              ? "finance.steeringA11b.status.none"
              : `finance.steeringA11b.status.${n.workflowStatus}`;
          const showAck =
            !terminal && (n.workflowStatus === null || n.workflowStatus === "open");
          const showAssignMe = !terminal && n.assigneeUserId !== currentUserId;
          const showUnassign =
            !terminal && n.workflowStatus === "in_progress" && n.assigneeUserId !== null;
          const showComplete = !terminal && n.workflowItemId !== null;
          const assigneeLine =
            n.assigneeUserId === null
              ? null
              : n.assigneeUserId === currentUserId
                ? t("finance.steeringA11b.assigneeYou")
                : (n.assigneeDisplayName ?? n.assigneeUserId.slice(0, 8));

          return (
            <li
              key={n.id}
              className="ui-section-muted flex flex-wrap items-start justify-between gap-2 rounded-[5px] px-2.5 py-2 text-xs"
            >
              <div className="min-w-0 flex-1">
                {n.link ? (
                  <Link href={n.link} className={shellInlineLinkClasses("text-xs font-medium")}>
                    {n.title}
                  </Link>
                ) : (
                  <span className="font-medium text-foreground">{n.title}</span>
                )}
                {n.notificationKind === "escalation" || n.notificationKind === "action_required" ? (
                  <p className="mt-0.5 text-[10px] ui-text-secondary">
                    {n.notificationKind === "escalation"
                      ? t("finance.steeringA12b.routingHintEscalation")
                      : t("finance.steeringA12b.routingHintActionRequired")}
                  </p>
                ) : null}
                <p className="mt-0.5 text-[10px] ui-text-muted">
                  {t("finance.steeringA10.attentionStrip.trustShort", { ruleId: n.ruleId })}
                </p>
                <p className="mt-0.5 text-[10px] ui-text-faint">
                  <span className="font-medium">{t(statusKey)}</span>
                  {assigneeLine ? (
                    <span className="ml-1">
                      {t("finance.steeringA11b.assigneeShort", { name: assigneeLine })}
                    </span>
                  ) : null}
                </p>
                {!terminal ? (
                  <p className="mt-0.5 text-[10px] ui-text-faint">
                    {canAssignToOthers
                      ? t("finance.steeringA12b.eligibleAssignIntro")
                      : t("finance.steeringA12b.selfAssignOnlyIntro")}
                  </p>
                ) : null}
                <p className="mt-0.5 text-[10px] ui-text-faint">
                  {fmt.dateTime(n.createdAt)}
                </p>
                {actionErrorById[n.id] ? (
                  <p className="mt-1 text-[10px] text-[var(--status-bad-fg)]" role="alert">
                    {resolveWorkflowErrorMessage(actionErrorById[n.id] ?? "")}
                  </p>
                ) : null}
              </div>
              <div className="flex max-w-[11rem] flex-col items-stretch gap-1 sm:max-w-none sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
                {showAck ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={pending}
                    className="shrink-0"
                    onClick={() =>
                      startTransition(async () => {
                        await runWorkflow(n.id, () => acknowledgeFinanceSteeringWorkflowSignal(n.id));
                      })
                    }
                  >
                    {t("finance.steeringA11b.acknowledge")}
                  </Button>
                ) : null}
                {showAssignMe ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={pending}
                    className="shrink-0"
                    onClick={() =>
                      startTransition(async () => {
                        await runWorkflow(n.id, () => assignFinanceSteeringWorkflowSignal(n.id));
                      })
                    }
                  >
                    {t("finance.steeringA11b.assignToMe")}
                  </Button>
                ) : null}
                {canAssignToOthers && !terminal && peerAssignableUsers.length > 0 ? (
                  <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center">
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        disabled={pending}
                        render={
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            id={`fs-assign-${n.id}`}
                            aria-label={t("finance.steeringA12b.assignSelectLabel")}
                            className="max-w-full min-w-[8rem] shrink-0 justify-between font-normal"
                          />
                        }
                      >
                        <span className="truncate">
                          {pickedAssigneeByNotifId[n.id]
                            ? (peerAssignableUsers.find((u) => u.userId === pickedAssigneeByNotifId[n.id])
                                ?.displayName ?? pickedAssigneeByNotifId[n.id].slice(0, 8))
                            : t("finance.steeringA12b.assignSelectPlaceholder")}
                        </span>
                        <ChevronDown className="size-3 shrink-0 text-muted-foreground" aria-hidden />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="start"
                        positionerClassName="z-[2000]"
                        className="max-h-64 min-w-[12rem]"
                      >
                        {peerAssignableUsers.map((u) => (
                          <DropdownMenuItem
                            key={u.userId}
                            onClick={() =>
                              setPickedAssigneeByNotifId((m) => ({ ...m, [n.id]: u.userId }))
                            }
                          >
                            {u.displayName}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      disabled={pending || !pickedAssigneeByNotifId[n.id]}
                      className="shrink-0"
                      onClick={() =>
                        startTransition(async () => {
                          const uid = pickedAssigneeByNotifId[n.id];
                          if (!uid) return;
                          await runWorkflow(n.id, () =>
                            assignFinanceSteeringWorkflowSignal(n.id, uid)
                          );
                        })
                      }
                    >
                      {t("finance.steeringA12b.assignSelectedUser")}
                    </Button>
                  </div>
                ) : null}
                {showUnassign ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={pending}
                    className="shrink-0"
                    onClick={() =>
                      startTransition(async () => {
                        await runWorkflow(n.id, () => unassignFinanceSteeringWorkflowSignal(n.id));
                      })
                    }
                  >
                    {t("finance.steeringA11b.unassign")}
                  </Button>
                ) : null}
                {showComplete ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={pending}
                    className="shrink-0"
                    onClick={() =>
                      startTransition(async () => {
                        await runWorkflow(n.id, () => completeFinanceSteeringWorkflowSignal(n.id));
                      })
                    }
                  >
                    {t("finance.steeringA11b.complete")}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  disabled={pending}
                  className="shrink-0"
                  onClick={() => onDismiss(n.id)}
                >
                  {t("finance.steeringA10.attentionStrip.dismiss")}
                </Button>
              </div>
            </li>
          );
        })}
        </ul>
      )}
      {hiddenCount > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={pending}
            onClick={onRestoreHidden}
          >
            {t("finance.steeringA10.attentionStrip.showHidden", { count: String(hiddenCount) })}
          </Button>
          {restoreError ? (
            <p className="text-[10px] text-[var(--status-bad-fg)]" role="alert">
              {restoreError}
            </p>
          ) : null}
        </div>
      ) : null}
    </>
  );

  if (flat) {
    return <div>{body}</div>;
  }

  return (
    <FinanceCollapsiblePanel
      panelId={panelId}
      regionId="finance-a10-attention"
      title={title}
      intro={intro}
      toggleLabel={t("finance.steeringA9.toggleSection")}
      defaultOpen={visible.length > 0}
      savedOpen={savedOpen}
      badgeCount={visible.length}
      badgeAriaLabel={title}
    >
      {body}
    </FinanceCollapsiblePanel>
  );
}
