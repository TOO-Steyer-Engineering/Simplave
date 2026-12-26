"use client";

import type { ReactNode } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import type { NodeRedStatus } from "@/lib/automations/nodered.server";
import { cn } from "@/lib/utils";

export type AutomationsEngineFeedback = { kind: "success" | "error"; text: string } | null;

function StatusDot({ ok }: { ok: boolean }) {
  return (
    <span
      className={cn(
        "inline-block size-2 shrink-0 rounded-full",
        ok ? "bg-[var(--status-ok)]" : "bg-muted-foreground/50",
      )}
    />
  );
}

function StatusDetailRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-foreground">{value}</span>
    </div>
  );
}

type Props = {
  status: NodeRedStatus;
  pending: boolean;
  feedback: AutomationsEngineFeedback;
  onRefresh: () => void;
  onStart: () => void;
  onStop: () => void;
};

export function AutomationsEngineStatusBadge({
  status,
  pending,
  feedback,
  onRefresh,
  onStart,
  onStop,
}: Props) {
  const { t } = useI18n();
  const dockerOk = status.availability.available;
  const badgeOk = dockerOk && status.running;
  const badgeLabel = status.running
    ? t("automations.status.running")
    : t("automations.status.stopped");

  return (
    <HoverCard>
      <HoverCardTrigger
        delay={120}
        closeDelay={80}
        render={
          <button
            type="button"
            className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            aria-label={t("automations.status.title")}
          >
            <StatusBadge ok={badgeOk} className="cursor-default uppercase tracking-normal">
              {badgeLabel}
            </StatusBadge>
          </button>
        }
      />
      <HoverCardContent side="bottom" align="end" sideOffset={8} className="w-72 p-0">
        <div className="flex flex-col gap-3 p-3">
          <div className="text-xs font-semibold text-foreground">{t("automations.status.title")}</div>

          <div className="flex flex-col gap-2 rounded-[5px] border border-border/60 bg-muted/30 p-2.5">
            <StatusDetailRow
              label={t("automations.detail.docker")}
              value={
                <span className="inline-flex items-center gap-1.5">
                  <StatusDot ok={dockerOk} />
                  {dockerOk
                    ? t("automations.status.dockerAvailable")
                    : t("automations.status.dockerMissing")}
                </span>
              }
            />
            <StatusDetailRow
              label={t("automations.detail.engine")}
              value={
                <span className="inline-flex items-center gap-1.5">
                  <StatusDot ok={status.running} />
                  {status.running
                    ? t("automations.status.running")
                    : t("automations.status.stopped")}
                </span>
              }
            />
            <StatusDetailRow label={t("automations.detail.image")} value={status.imageTag} />
            <StatusDetailRow label={t("automations.detail.port")} value={status.port} />
          </div>

          <div className="flex flex-wrap gap-2">
            {!status.running ? (
              <Button type="button" size="sm" onClick={onStart} disabled={pending || !dockerOk}>
                {pending ? t("automations.action.working") : t("automations.action.start")}
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onStop}
                disabled={pending}
              >
                {pending ? t("automations.action.working") : t("automations.action.stop")}
              </Button>
            )}
            <Button type="button" size="sm" variant="outline" onClick={onRefresh} disabled={pending}>
              {t("automations.action.refresh")}
            </Button>
          </div>

          {feedback ? (
            <p
              className={cn(
                "text-xs",
                feedback.kind === "success"
                  ? "text-[var(--status-ok-fg)]"
                  : "text-destructive",
              )}
            >
              {feedback.text}
            </p>
          ) : null}
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}
