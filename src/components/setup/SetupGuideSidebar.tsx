"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Circle, SkipForward } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useI18n } from "@/i18n/I18nProvider";
import { Routes } from "@/lib/routes";
import { getWizardTaskStatus } from "@/lib/setup/setup-wizard-task-status";
import {
  getFlatWizardTasks,
  getNextWizardTaskId,
  getPreviousWizardTaskId,
  getWizardTaskById,
  isWizardTaskDone,
  WIZARD_STEPS,
  type WizardTask,
} from "@/lib/setup-wizard-registry";
import { cn } from "@/lib/utils";

import { buildGuideTaskHref, useSetupGuide } from "./SetupGuideProvider";

type SetupGuideSidebarProps = {
  /** Sheet / embedded mode without outer aside chrome */
  embedded?: boolean;
  className?: string;
  /** Called after navigating to a task (e.g. close mobile sheet) */
  onTaskNavigate?: () => void;
};

function getTaskHint(t: (key: string) => string, taskId: string): string {
  const key = `settings.setupWizard.tasks.${taskId}.hint`;
  const value = t(key);
  return value === key ? "" : value;
}

function TaskStatusIcon({ status }: { status: ReturnType<typeof getWizardTaskStatus> }) {
  if (status === "skipped") {
    return <SkipForward className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />;
  }
  if (status === "done" || status === "auto") {
    return <Check className="size-3.5 shrink-0 text-[var(--status-ok-fg)]" aria-hidden />;
  }
  return <Circle className="size-3.5 shrink-0 text-muted-foreground/60" aria-hidden />;
}

function SetupGuidePanel({ onTaskNavigate }: { onTaskNavigate?: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const {
    active,
    currentTaskId,
    resolution,
    exitGuide,
    goBack,
    goNext,
    skipCurrent,
  } = useSetupGuide();

  const [pending, setPending] = useState(false);
  const [openSteps, setOpenSteps] = useState<Record<string, boolean>>({});

  const flatTasks = useMemo(() => getFlatWizardTasks(), []);
  const currentTask = currentTaskId ? getWizardTaskById(currentTaskId) : undefined;
  const currentStatus = currentTask ? getWizardTaskStatus(currentTask, resolution) : null;

  const completedCount = useMemo(
    () => flatTasks.filter((task) => isWizardTaskDone(task, resolution)).length,
    [flatTasks, resolution],
  );
  const totalCount = flatTasks.length;
  const progressValue = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const allRequiredDone = useMemo(
    () => flatTasks.filter((task) => task.required).every((task) => isWizardTaskDone(task, resolution)),
    [flatTasks, resolution],
  );
  const onLastTask = Boolean(currentTaskId && !getNextWizardTaskId(currentTaskId));
  const currentTaskDone = currentTask ? isWizardTaskDone(currentTask, resolution) : false;
  const showCompletion = allRequiredDone && onLastTask && currentTaskDone;

  const canGoBack = Boolean(currentTaskId && getPreviousWizardTaskId(currentTaskId));
  const canSkip = Boolean(currentTask && !currentTask.required);
  const taskHint = currentTaskId ? getTaskHint(t, currentTaskId) : "";

  useEffect(() => {
    if (!currentTaskId) return;
    const step = WIZARD_STEPS.find((entry) => entry.tasks.some((task) => task.id === currentTaskId));
    if (!step) return;
    setOpenSteps((prev) => ({ ...prev, [step.id]: true }));
  }, [currentTaskId]);

  if (!active) return null;

  const navigateToTask = (task: WizardTask) => {
    router.push(buildGuideTaskHref(task, task.id));
    onTaskNavigate?.();
  };

  const runAction = async (action: () => Promise<void>) => {
    setPending(true);
    try {
      await action();
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <header className="shrink-0 space-y-3 border-b border-[var(--shell-border-subtle)] px-4 py-4">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-foreground">{t("settings.setupWizard.guide.title")}</h2>
          <p className="text-xs text-muted-foreground tabular-nums">
            {t("settings.setupWizard.guide.progress", { completed: completedCount, total: totalCount })}
          </p>
        </div>
        <Progress value={progressValue} className="gap-2">
          <span className="sr-only">
            {t("settings.setupWizard.guide.progress", { completed: completedCount, total: totalCount })}
          </span>
        </Progress>
      </header>

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-1 px-2 py-3">
          {WIZARD_STEPS.map((step) => {
            const stepOpen = openSteps[step.id] ?? false;
            const stepLabel = t(step.labelKey);

            return (
              <Collapsible
                key={step.id}
                open={stepOpen}
                onOpenChange={(open) => setOpenSteps((prev) => ({ ...prev, [step.id]: open }))}
              >
                <CollapsibleTrigger className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm font-medium text-foreground hover:bg-muted/60">
                  <ChevronDown
                    className={cn(
                      "size-4 shrink-0 text-muted-foreground transition-transform",
                      stepOpen && "rotate-180",
                    )}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1 truncate">{stepLabel}</span>
                </CollapsibleTrigger>
                <CollapsibleContent className="space-y-0.5 pb-2 pl-6 pr-1">
                  {step.tasks.map((task) => {
                    const status = getWizardTaskStatus(task, resolution);
                    const isCurrent = task.id === currentTaskId;

                    return (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => navigateToTask(task)}
                        className={cn(
                          "flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors",
                          isCurrent
                            ? "bg-[var(--nav-link-active-bg)] text-foreground"
                            : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                        )}
                      >
                        <TaskStatusIcon status={status} />
                        <span className="min-w-0 flex-1 leading-snug">{t(task.labelKey)}</span>
                      </button>
                    );
                  })}
                </CollapsibleContent>
              </Collapsible>
            );
          })}
        </div>
      </ScrollArea>

      <footer className="shrink-0 space-y-3 border-t border-[var(--shell-border-subtle)] bg-[var(--shell-sidebar-bg)] px-4 py-4">
        {showCompletion ? (
          <div className="space-y-3 rounded-lg border border-[var(--shell-border-subtle)] bg-background/60 p-3">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">
                {t("settings.setupWizard.guide.completedTitle")}
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {t("settings.setupWizard.guide.completedBody")}
              </p>
            </div>
            <Button size="sm" className="w-full" nativeButton={false} render={<Link href={Routes.dashboard} />}>
              {t("settings.setupWizard.guide.completedCta")}
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            {taskHint ? (
              <p className="text-xs leading-relaxed text-muted-foreground">{taskHint}</p>
            ) : null}
            {currentStatus === "auto" ? (
              <p className="text-xs text-[var(--status-ok-fg)]">
                {t("settings.setupWizard.guide.autoDetected")}
              </p>
            ) : null}
            {currentStatus === "manual" ? (
              <p className="text-xs text-muted-foreground">
                {t("settings.setupWizard.guide.manualRequired")}
              </p>
            ) : null}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full min-w-0"
            disabled={!canGoBack || pending}
            onClick={goBack}
          >
            {t("settings.setupWizard.guide.back")}
          </Button>
          <Button
            type="button"
            size="sm"
            className="w-full min-w-0"
            disabled={pending || !currentTaskId}
            onClick={() => void runAction(goNext)}
          >
            {t("settings.setupWizard.guide.next")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full min-w-0"
            disabled={!canSkip || pending}
            onClick={() => void runAction(skipCurrent)}
          >
            {t("settings.setupWizard.guide.skip")}
          </Button>
          <AlertDialog>
            <AlertDialogTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full min-w-0"
                  disabled={pending}
                />
              }
            >
              {t("settings.setupWizard.guide.finish")}
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("settings.setupWizard.guide.exitConfirmTitle")}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t("settings.setupWizard.guide.exitConfirmBody")}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("settings.setupWizard.guide.exitConfirmCancel")}</AlertDialogCancel>
                <AlertDialogAction onClick={exitGuide}>
                  {t("settings.setupWizard.guide.exitConfirmAction")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </footer>
    </>
  );
}

export function SetupGuideSidebar({ embedded = false, className, onTaskNavigate }: SetupGuideSidebarProps) {
  const panel = <SetupGuidePanel onTaskNavigate={onTaskNavigate} />;

  if (embedded) {
    return (
      <div
        className={cn(
          "flex h-full min-h-0 flex-col bg-[var(--shell-sidebar-bg)]",
          className,
        )}
      >
        {panel}
      </div>
    );
  }

  return (
    <aside
      className={cn(
        "flex h-full w-64 shrink-0 flex-col border-r border-[var(--shell-border-subtle)] bg-[var(--shell-sidebar-bg)]",
        className,
      )}
    >
      {panel}
    </aside>
  );
}
