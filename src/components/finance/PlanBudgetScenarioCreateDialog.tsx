"use client";

import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useT } from "@/i18n/useT";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import {
  formDialogControlClass,
  formDialogFieldStackClass,
  formDialogFooterClass,
  formDialogFormClass,
  formSheetControlClass,
} from "@/lib/ui/dialog-form-patterns";
import { createPlanBudgetScenarioAction } from "@/app/(main)/dashboard/finance/plan-budget/actions";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function PlanBudgetScenarioCreateDialog({ open, onOpenChange }: Props) {
  const t = useT();

  return (
    <CreateSideSheet open={open} onOpenChange={onOpenChange}>
      <SheetHeader className="shrink-0">
        <SheetTitle>{t("finance.planBudget.scenarioSectionTitle")}</SheetTitle>
        <SheetDescription>{t("finance.planBudget.scenarioSectionHint")}</SheetDescription>
      </SheetHeader>

      <form action={createPlanBudgetScenarioAction} className={formDialogFormClass}>
        <ModalDialogBody variant="form" inset="sheet">
          <div className={formDialogFieldStackClass}>
            <span className="text-sm font-medium">{t("finance.planBudget.newScenarioName")}</span>
            <Input
              type="text"
              name="new_scenario_name"
              maxLength={200}
              required
              className={cn(formDialogControlClass, formSheetControlClass)}
              placeholder={t("finance.planBudget.newScenarioPlaceholder")}
            />
          </div>
        </ModalDialogBody>

        <SheetFooter className={formDialogFooterClass}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button type="submit">{t("finance.planBudget.createScenarioSubmit")}</Button>
        </SheetFooter>
      </form>
    </CreateSideSheet>
  );
}
