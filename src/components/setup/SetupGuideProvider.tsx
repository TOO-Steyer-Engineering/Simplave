"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import {
  completeSetupWizardTask,
  skipSetupWizardTask,
} from "@/app/(main)/settings/setup-wizard/actions";
import {
  buildWizardTaskResolution,
  getWizardTaskStatus,
} from "@/lib/setup/setup-wizard-task-status";
import {
  markTaskCompleted,
  markTaskSkipped,
  type SetupWizardProgress,
} from "@/lib/setup/setup-wizard-progress";
import {
  getFirstOpenWizardTaskId,
  getNextWizardTaskId,
  getPreviousWizardTaskId,
  getWizardTaskById,
  SETUP_WIZARD_ROUTES,
  type WizardTask,
  type WizardTaskResolution,
} from "@/lib/setup-wizard-registry";

const STORAGE_ACTIVE_KEY = "easyerp.setupGuide.active";
const STORAGE_TASK_KEY = "easyerp.setupGuide.task";

export function buildGuideTaskHref(task: WizardTask, taskId: string): string {
  const base = task.route;
  const join = base.includes("?") ? "&" : "?";
  return `${base}${join}guide=1&task=${encodeURIComponent(taskId)}`;
}

function readSessionGuide(): { active: boolean; taskId: string | null } {
  if (typeof window === "undefined") {
    return { active: false, taskId: null };
  }
  return {
    active: sessionStorage.getItem(STORAGE_ACTIVE_KEY) === "1",
    taskId: sessionStorage.getItem(STORAGE_TASK_KEY),
  };
}

function writeSessionGuide(active: boolean, taskId: string | null): void {
  if (typeof window === "undefined") return;
  if (active && taskId) {
    sessionStorage.setItem(STORAGE_ACTIVE_KEY, "1");
    sessionStorage.setItem(STORAGE_TASK_KEY, taskId);
    return;
  }
  sessionStorage.removeItem(STORAGE_ACTIVE_KEY);
  sessionStorage.removeItem(STORAGE_TASK_KEY);
}

type SetupGuideContextValue = {
  active: boolean;
  currentTaskId: string | null;
  resolution: WizardTaskResolution;
  progress: SetupWizardProgress;
  autoBlocks: Record<string, boolean>;
  isGuideRoute: boolean;
  /** Mobile: SidebarTrigger opens guide sheet instead of app sidebar */
  guideControlsSidebar: boolean;
  guideSheetOpen: boolean;
  setGuideSheetOpen: (open: boolean) => void;
  startGuide: (firstTaskId?: string) => void;
  exitGuide: () => void;
  goNext: () => Promise<void>;
  goBack: () => void;
  skipCurrent: () => Promise<void>;
};

const SetupGuideContext = createContext<SetupGuideContextValue | null>(null);

export function useSetupGuide(): SetupGuideContextValue {
  const ctx = useContext(SetupGuideContext);
  if (!ctx) {
    throw new Error("useSetupGuide must be used within SetupGuideProvider");
  }
  return ctx;
}

type SetupGuideProviderProps = {
  children: ReactNode;
  initialProgress: SetupWizardProgress;
  initialAutoBlocks: Record<string, boolean>;
  completedAt?: string | null;
  disabled?: boolean;
};

export function SetupGuideProvider({
  children,
  initialProgress,
  initialAutoBlocks,
  disabled = false,
}: SetupGuideProviderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [progress, setProgress] = useState(initialProgress);
  const [autoBlocks, setAutoBlocks] = useState(initialAutoBlocks);
  const [sessionActive, setSessionActive] = useState(false);
  const [guideSheetOpen, setGuideSheetOpen] = useState(false);

  useEffect(() => {
    setProgress(initialProgress);
  }, [initialProgress]);

  useEffect(() => {
    setAutoBlocks(initialAutoBlocks);
  }, [initialAutoBlocks]);

  useEffect(() => {
    if (disabled) return;
    const stored = readSessionGuide();
    setSessionActive(stored.active);
  }, [disabled, pathname, searchParams]);

  const isGuideRoute = searchParams.get("guide") === "1";
  const taskParam = searchParams.get("task");
  const currentTaskId = taskParam ?? (sessionActive ? readSessionGuide().taskId : null);

  const resolution = useMemo(
    () => buildWizardTaskResolution(progress, autoBlocks),
    [progress, autoBlocks],
  );

  const active = !disabled && (isGuideRoute || sessionActive);
  const guideControlsSidebar = active;

  const navigateToTask = useCallback(
    (taskId: string, method: "push" | "replace" = "push") => {
      const task = getWizardTaskById(taskId);
      if (!task) return;
      writeSessionGuide(true, taskId);
      setSessionActive(true);
      const href = buildGuideTaskHref(task, taskId);
      if (method === "replace") {
        router.replace(href);
      } else {
        router.push(href);
      }
    },
    [router],
  );

  const startGuide = useCallback(
    (firstTaskId?: string) => {
      if (disabled) return;
      const taskId = firstTaskId ?? getFirstOpenWizardTaskId(resolution);
      navigateToTask(taskId);
    },
    [disabled, navigateToTask, resolution],
  );

  const exitGuide = useCallback(() => {
    writeSessionGuide(false, null);
    setSessionActive(false);
    router.push(SETUP_WIZARD_ROUTES.reRun);
  }, [router]);

  const goBack = useCallback(() => {
    if (disabled || !currentTaskId) return;
    const previousId = getPreviousWizardTaskId(currentTaskId);
    if (!previousId) return;
    navigateToTask(previousId);
  }, [currentTaskId, disabled, navigateToTask]);

  const goNext = useCallback(async () => {
    if (disabled || !currentTaskId) return;

    const task = getWizardTaskById(currentTaskId);
    if (!task) return;

    const status = getWizardTaskStatus(task, resolution);
    if (status === "manual") {
      const result = await completeSetupWizardTask(currentTaskId);
      if (!result.ok) return;
      setProgress((prev) => markTaskCompleted(prev, currentTaskId));
    }

    const nextId = getNextWizardTaskId(currentTaskId);
    if (nextId) {
      navigateToTask(nextId);
      return;
    }

    writeSessionGuide(true, currentTaskId);
    setSessionActive(true);
    router.refresh();
  }, [autoBlocks, currentTaskId, disabled, navigateToTask, progress, resolution, router]);

  const skipCurrent = useCallback(async () => {
    if (disabled || !currentTaskId) return;

    const task = getWizardTaskById(currentTaskId);
    if (!task || task.required) return;

    const result = await skipSetupWizardTask(currentTaskId);
    if (!result.ok) return;

    const nextProgress = markTaskSkipped(progress, currentTaskId);
    setProgress(nextProgress);

    const nextId = getNextWizardTaskId(currentTaskId);
    if (nextId) {
      navigateToTask(nextId);
      return;
    }

    writeSessionGuide(true, currentTaskId);
    setSessionActive(true);
    router.refresh();
  }, [currentTaskId, disabled, navigateToTask, progress, router]);

  useEffect(() => {
    if (disabled || !isGuideRoute) return;

    if (taskParam) {
      writeSessionGuide(true, taskParam);
      setSessionActive(true);
      return;
    }

    const firstOpen = getFirstOpenWizardTaskId(resolution);
    navigateToTask(firstOpen, "replace");
  }, [disabled, isGuideRoute, navigateToTask, resolution, taskParam]);

  useEffect(() => {
    if (disabled || isGuideRoute) return;

    const stored = readSessionGuide();
    if (!stored.active || !stored.taskId) return;

    const task = getWizardTaskById(stored.taskId);
    if (!task) return;

    const expectedPath = task.route.split("?")[0];
    if (pathname !== expectedPath) return;

    navigateToTask(stored.taskId, "replace");
  }, [disabled, isGuideRoute, navigateToTask, pathname]);

  const value = useMemo<SetupGuideContextValue>(
    () => ({
      active,
      currentTaskId,
      resolution,
      progress,
      autoBlocks,
      isGuideRoute,
      guideControlsSidebar,
      guideSheetOpen,
      setGuideSheetOpen,
      startGuide,
      exitGuide,
      goNext,
      goBack,
      skipCurrent,
    }),
    [
      active,
      autoBlocks,
      currentTaskId,
      exitGuide,
      goBack,
      goNext,
      guideControlsSidebar,
      guideSheetOpen,
      isGuideRoute,
      progress,
      resolution,
      skipCurrent,
      startGuide,
    ],
  );

  return <SetupGuideContext.Provider value={value}>{children}</SetupGuideContext.Provider>;
}
