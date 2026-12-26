"use client";

import * as React from "react";
import { Check, Circle, Loader2, X } from "lucide-react";
import { useT } from "@/i18n/useT";
import { InstallerTerminalLog } from "@/components/system/InstallerTerminalLog";
import { isSchemaInstallInProgress } from "@/components/system/use-live-schema-install-status";
import { type DatabaseSchemaInstallationStatus } from "@/lib/database/config";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type StepKey = "saving" | "connecting" | "installing";
export type InstallationStepStatus = "pending" | "current" | "done" | "error";

export function formatInstallationStepStatus(
  installation: DatabaseSchemaInstallationStatus,
  step: StepKey,
): InstallationStepStatus {
  if (installation.phase === "error") {
    if (step === "saving") return "done";
    if (
      step === "connecting" &&
      installation.completedMigrations === 0 &&
      !installation.currentMigrationName
    ) {
      return "error";
    }
    if (step === "installing") return "error";
    if (step === "connecting") return "done";
  }

  if (installation.phase === "completed") {
    return "done";
  }

  if (step === "saving") {
    return installation.phase === "saving_config"
      ? "current"
      : installation.phase === "idle"
        ? "pending"
        : "done";
  }

  if (step === "connecting") {
    if (installation.phase === "connecting") return "current";
    if (installation.phase === "saving_config" || installation.phase === "idle") {
      return "pending";
    }
    return "done";
  }

  if (installation.phase === "installing") return "current";
  if (
    installation.phase === "saving_config" ||
    installation.phase === "connecting" ||
    installation.phase === "idle"
  ) {
    return "pending";
  }
  return "done";
}

function StepRow({
  label,
  status,
  detail,
}: {
  label: string;
  status: InstallationStepStatus;
  detail: string;
}) {
  const Icon =
    status === "done"
      ? Check
      : status === "current"
        ? Loader2
        : status === "error"
          ? X
          : Circle;

  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-lg border px-4 py-3 transition-colors",
        status === "done" && "border-[var(--status-ok-border)] bg-[var(--status-ok-bg)]/90",
        status === "current" && "border-[var(--theme-brand-callout-border)] bg-[var(--theme-brand-callout-bg)]/90 shadow-[0_0_0_1px_rgba(34,211,238,0.25)]",
        status === "error" && "border-[var(--status-bad-border)] bg-[var(--status-bad-bg)]/90",
        status === "pending" && "border-[var(--shell-border-subtle)]/80 bg-[var(--color-neutral-100)]/80 opacity-80",
      )}
      data-step-status={status}
    >
      <span
        className={cn(
          "mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full border",
          status === "done" && "border-[var(--status-ok)] bg-[var(--status-ok)] text-white",
          status === "current" && "border-[var(--theme-brand-primary)] bg-[var(--theme-button-primary-bg)] text-white",
          status === "error" && "border-[var(--status-bad)] bg-[var(--status-bad)] text-white",
          status === "pending" && "border-[var(--shell-border-subtle)] bg-white text-[var(--shell-text-muted)]",
        )}
        aria-hidden
      >
        <Icon
          className={cn("size-3", status === "current" && "animate-spin")}
          strokeWidth={status === "pending" ? 1.75 : 2.5}
        />
      </span>
      <div className="min-w-0 space-y-1">
        <div
          className={cn(
            "text-sm font-medium",
            status === "done" && "text-[var(--status-ok-fg)]",
            status === "current" && "text-[var(--shell-text-primary)]",
            status === "error" && "text-[var(--status-bad-fg)]",
            status === "pending" && "text-[var(--shell-text-secondary)]",
          )}
        >
          {label}
        </div>
        <div
          className={cn(
            "text-xs leading-5",
            status === "done" && "text-[var(--status-ok-fg)]/90",
            status === "current" && "text-[var(--shell-text-secondary)]",
            status === "error" && "text-[var(--status-bad-fg)]",
            status === "pending" && "text-[var(--shell-text-muted)]",
          )}
        >
          {detail}
        </div>
      </div>
    </div>
  );
}

function stepDetailKey(step: StepKey, status: InstallationStepStatus): string {
  if (status === "done") return `configureDatabase.progress.step${capitalize(step)}Done`;
  if (status === "current") return `configureDatabase.progress.step${capitalize(step)}Detail`;
  if (status === "error") return `configureDatabase.progress.step${capitalize(step)}Error`;
  return `configureDatabase.progress.step${capitalize(step)}Detail`;
}

function capitalize(step: StepKey): string {
  return step.charAt(0).toUpperCase() + step.slice(1);
}

type DatabaseSchemaInstallationProgressProps = {
  installation: DatabaseSchemaInstallationStatus | null;
  isActive?: boolean;
  logLines?: string[];
};

export function DatabaseSchemaInstallationProgress({
  installation,
  isActive = false,
  logLines = [],
}: DatabaseSchemaInstallationProgressProps) {
  const t = useT();

  const shouldRender =
    isActive ||
    installation?.active ||
    installation?.phase === "completed" ||
    installation?.phase === "error";

  if (!shouldRender || !installation) {
    return null;
  }

  const total = installation.totalMigrations;
  const completed = installation.completedMigrations;
  const progressPercent =
    total > 0
      ? Math.min(100, Math.round((completed / total) * 100))
      : installation.phase === "completed"
        ? 100
        : installation.phase === "installing"
          ? 35
          : installation.phase === "connecting"
            ? 18
            : 8;

  const headline =
    installation.phase === "completed"
      ? t("configureDatabase.progress.headlineCompleted")
      : installation.phase === "error"
        ? t("configureDatabase.progress.headlineError")
        : t("configureDatabase.progress.headlineRunning");

  const migrationDetail =
    total > 0
      ? t("configureDatabase.progress.migrationCount", {
          completed,
          total,
        })
      : installation.phase === "installing"
        ? t("configureDatabase.progress.preparing")
        : t("configureDatabase.progress.waiting");

  const steps: StepKey[] = ["saving", "connecting", "installing"];

  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-white p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h4 className="text-base font-semibold text-[var(--shell-text-primary)]">{headline}</h4>
          <p className="mt-1 text-sm leading-6 text-[var(--shell-text-secondary)]">
            {installation.phase === "completed"
              ? t("configureDatabase.progress.headlineCompleted")
              : (installation.message ?? t("configureDatabase.progress.defaultMessage"))}
          </p>
        </div>
        <Badge
          variant={installation.phase === "error" ? "destructive" : "neutral"}
          className="h-6 gap-1.5 px-2.5 py-1 text-xs font-semibold uppercase tracking-[0.12em]"
        >
          {migrationDetail}
        </Badge>
      </div>

      <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[var(--color-neutral-100)]">
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-500",
            installation.phase === "completed"
              ? "bg-gradient-to-r from-emerald-500 to-teal-600"
              : installation.phase === "error"
                ? "bg-gradient-to-r from-red-500 to-rose-600"
                : "bg-gradient-to-r from-cyan-500 to-blue-600",
          )}
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {installation.currentMigrationName ? (
        <div className="mt-3 rounded-lg border border-[var(--theme-brand-callout-border)] bg-white/90 px-4 py-3 text-xs leading-6 text-[var(--shell-text-secondary)]">
          <div className="font-medium text-[var(--shell-text-primary)]">
            {t("configureDatabase.progress.currentMigration")}
          </div>
          <div className="mt-1 break-all font-mono">{installation.currentMigrationName}</div>
        </div>
      ) : null}

      <InstallerTerminalLog
        className="mt-4"
        title={t("configureDatabase.docker.installLogTitle")}
        subtitle={installation.message ?? undefined}
        lines={logLines}
        active={isActive || isSchemaInstallInProgress(installation)}
      />

      <div className="mt-4 grid gap-3">
        {steps.map((step) => {
          const status = formatInstallationStepStatus(installation, step);
          return (
            <StepRow
              key={step}
              label={t(`configureDatabase.progress.step${capitalize(step)}`)}
              status={status}
              detail={t(stepDetailKey(step, status))}
            />
          );
        })}
      </div>
    </section>
  );
}
