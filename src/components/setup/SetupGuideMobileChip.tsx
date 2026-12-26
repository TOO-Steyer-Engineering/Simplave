"use client";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { SIDEBAR_SHEET_WIDTH } from "@/components/ui/sidebar";
import { useI18n } from "@/i18n/I18nProvider";
import {
  getFlatWizardTasks,
  isWizardTaskDone,
} from "@/lib/setup-wizard-registry";

import { SetupGuideSidebar } from "./SetupGuideSidebar";
import { useSetupGuide } from "./SetupGuideProvider";

export function SetupGuideMobileChip() {
  const { t } = useI18n();
  const guide = useSetupGuide();

  if (!guide.active) return null;

  const flatTasks = getFlatWizardTasks();
  const completed = flatTasks.filter((task) => isWizardTaskDone(task, guide.resolution)).length;
  const total = flatTasks.length;

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="fixed bottom-4 left-4 z-50 shadow-md"
        onClick={() => guide.setGuideSheetOpen(true)}
      >
        {t("settings.setupWizard.guide.mobileChip", { completed, total })}
      </Button>

      <Sheet open={guide.guideSheetOpen} onOpenChange={guide.setGuideSheetOpen}>
        <SheetContent
          side="left"
          className="max-w-[85vw] p-0"
          style={{ width: SIDEBAR_SHEET_WIDTH }}
        >
          <SheetHeader className="sr-only">
            <SheetTitle>{t("settings.setupWizard.guide.title")}</SheetTitle>
          </SheetHeader>
          <SetupGuideSidebar embedded onTaskNavigate={() => guide.setGuideSheetOpen(false)} />
        </SheetContent>
      </Sheet>
    </>
  );
}
