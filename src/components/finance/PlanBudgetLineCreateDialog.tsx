"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MonthPicker } from "@/components/ui/month-picker";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { CurrencyFormField } from "@/components/system/CurrencyCombobox";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";
import {
  formDialogBodyClass,
  formDialogContentClass,
  formDialogControlClass,
  formDialogFieldStackClass,
  formDialogFooterClass,
  formDialogGridClass,
} from "@/lib/ui/dialog-form-patterns";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  createPlanBudgetLineAction,
  updatePlanBudgetLineAction,
} from "@/app/(main)/dashboard/finance/plan-budget/actions";
import { soleLegalEntityId } from "@/lib/finance/resolve-default-legal-entity-id";
import type { PlanBudgetLineWithLabels } from "@/lib/finance/plan-budget-lines-service";
import {
  planAmountMinorToMajorFields,
  sanitizeMajorAmountInput,
} from "@/lib/finance/plan-budget-amount-input";

type ProjectOption = { id: string; code: string | null; name: string | null };
type LegalEntityOption = { id: string; name: string | null };
type CostCenterOption = { id: string; code: string | null; name: string | null };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  scenarioId: string;
  defaultYearMonth: string;
  legalEntities: LegalEntityOption[];
  projects: ProjectOption[];
  costCenters: CostCenterOption[];
  line?: PlanBudgetLineWithLabels | null;
};

function projectLabel(p: ProjectOption) {
  return [p.code, p.name].filter(Boolean).join(" · ");
}

function costCenterLabel(c: CostCenterOption) {
  return [c.code, c.name].filter(Boolean).join(" · ");
}

function periodYearMonthFromLine(line: PlanBudgetLineWithLabels): string {
  return line.period_start.length >= 7 ? line.period_start.slice(0, 7) : line.period_start;
}

export function PlanBudgetLineCreateDialog({
  open,
  onOpenChange,
  scenarioId,
  defaultYearMonth,
  legalEntities,
  projects,
  costCenters,
  line = null,
}: Props) {
  const t = useT();
  const defaultLegalEntityId = soleLegalEntityId(legalEntities);
  const isEdit = line != null;

  const [revenueAmount, setRevenueAmount] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");

  useEffect(() => {
    if (!open) return;
    if (line) {
      const fields = planAmountMinorToMajorFields(line.plan_amount_minor);
      setRevenueAmount(fields.revenue);
      setExpenseAmount(fields.expense);
    } else {
      setRevenueAmount("");
      setExpenseAmount("");
    }
  }, [open, line]);

  const revenueLocked = expenseAmount.trim().length > 0;
  const expenseLocked = revenueAmount.trim().length > 0;

  const periodDefault = line ? periodYearMonthFromLine(line) : defaultYearMonth;
  const legalEntityDefault = line?.legal_entity_id ?? defaultLegalEntityId;
  const projectDefault = line?.project_id ?? "";
  const costCenterDefault = line?.cost_center_id ?? "";
  const notesDefault = line?.notes ?? "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={formDialogContentClass}>
        <DialogHeader className="shrink-0">
          <DialogTitle>
            {isEdit ? t("finance.planBudget.formSectionTitleEdit") : t("finance.planBudget.formSectionTitle")}
          </DialogTitle>
          <DialogDescription>{t("finance.planBudget.formSectionHint")}</DialogDescription>
        </DialogHeader>

        <form
          key={line?.id ?? "create"}
          action={isEdit ? updatePlanBudgetLineAction : createPlanBudgetLineAction}
          className="flex min-h-0 flex-1 flex-col"
        >
          <input type="hidden" name="scenario_id" value={scenarioId} />
          {isEdit ? <input type="hidden" name="id" value={line.id} /> : null}
          <ModalDialogBody variant="form">
            <div className={formDialogGridClass}>
              <div className={formDialogFieldStackClass}>
                <span className="text-sm font-medium">{t("finance.planBudget.fieldPeriod")}</span>
                <MonthPicker
                  className={formDialogControlClass}
                  name="period_year_month"
                  defaultValue={periodDefault}
                  required
                />
              </div>
              <div className={formDialogFieldStackClass}>
                <span className="text-sm font-medium">{t("finance.planBudget.fieldLegalEntity")}</span>
                <NativeSelect
                  name="legal_entity_id"
                  required
                  className={formDialogControlClass}
                  defaultValue={legalEntityDefault}
                >
                  {legalEntities.length !== 1 ? (
                    <option value="">{t("finance.planBudget.selectPlaceholder")}</option>
                  ) : null}
                  {legalEntities.map((le) => (
                    <option key={le.id} value={le.id}>
                      {le.name ?? le.id}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className={formDialogFieldStackClass}>
                <span className="text-sm font-medium">{t("finance.planBudget.fieldProject")}</span>
                <NativeSelect
                  name="project_id"
                  className={formDialogControlClass}
                  defaultValue={projectDefault}
                >
                  <option value="">{t("finance.planBudget.optionalNone")}</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {projectLabel(p)}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className={formDialogFieldStackClass}>
                <span className="text-sm font-medium">{t("finance.planBudget.fieldCostCenter")}</span>
                <NativeSelect
                  name="cost_center_id"
                  className={formDialogControlClass}
                  defaultValue={costCenterDefault}
                >
                  <option value="">{t("finance.planBudget.optionalNone")}</option>
                  {costCenters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {costCenterLabel(c)}
                    </option>
                  ))}
                </NativeSelect>
                <span className="text-xs text-muted-foreground">
                  {t("finance.planBudget.costCenterFutureHook")}
                </span>
              </div>
              <div className="col-span-full grid gap-3 sm:grid-cols-2">
                <div className={formDialogFieldStackClass}>
                  <span className="text-sm font-medium">{t("finance.planBudget.fieldPlanRevenue")}</span>
                  <Input
                    name="amount_revenue_major"
                    type="text"
                    inputMode="decimal"
                    placeholder={t("finance.planBudget.fieldPlanRevenuePlaceholder")}
                    className={cn(formDialogControlClass, "tabular-nums")}
                    value={revenueAmount}
                    disabled={revenueLocked}
                    onChange={(e) => setRevenueAmount(sanitizeMajorAmountInput(e.target.value))}
                  />
                </div>
                <div className={formDialogFieldStackClass}>
                  <span className="text-sm font-medium">{t("finance.planBudget.fieldPlanExpense")}</span>
                  <Input
                    name="amount_expense_major"
                    type="text"
                    inputMode="decimal"
                    placeholder={t("finance.planBudget.fieldPlanExpensePlaceholder")}
                    className={cn(formDialogControlClass, "tabular-nums")}
                    value={expenseAmount}
                    disabled={expenseLocked}
                    onChange={(e) => setExpenseAmount(sanitizeMajorAmountInput(e.target.value))}
                  />
                </div>
              </div>
              <div className={formDialogFieldStackClass}>
                <span className="text-sm font-medium">{t("finance.planBudget.fieldCurrency")}</span>
                <CurrencyFormField
                  name="currency_code"
                  className={formDialogControlClass}
                  defaultValue={line?.currency_code}
                />
              </div>
              <p
                className="col-span-full rounded-[5px] border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground"
              >
                {t("finance.planBudget.fieldAmountInfo")}
              </p>
              <div className={cn(formDialogFieldStackClass, "col-span-full")}>
                <span className="text-sm font-medium">{t("finance.planBudget.fieldNotes")}</span>
                <Textarea
                  name="notes"
                  rows={3}
                  className={formDialogControlClass}
                  defaultValue={notesDefault}
                />
              </div>
            </div>
          </ModalDialogBody>

          <DialogFooter className={formDialogFooterClass}>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit">
              {isEdit ? t("finance.planBudget.submitUpdate") : t("finance.planBudget.submitCreate")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
