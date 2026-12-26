"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";
import { payrollPeriodStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import {
  ModalDialogBody,
  financeViewDialogContentClass,
  financeViewDialogFieldGridClass,
  financeViewDialogFooterActionsClass,
  financeViewDialogFooterClass,
  financeViewDialogHeaderClass,
  financeViewDialogTitleClass,
  FinanceViewDialogCloseButton,
  FinanceViewDialogPrimaryButton,
  FinanceViewDialogViewField,
} from "@/components/finance/FinanceViewDialogParts";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type { PayrollPeriodRow } from "@/components/hr/payroll/PayrollPeriodsBrowseTable";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  period: (PayrollPeriodRow & { legal_entity_id?: string | null }) | null;
  legalEntityName?: string | null;
  onOpenEmployeeData: (period: PayrollPeriodRow) => void;
  onInitialize: (period: PayrollPeriodRow) => void;
  onStatusChange: (periodId: string, status: string) => void;
  onGoExport: (period: PayrollPeriodRow) => void;
};

export function PayrollPeriodViewDialog({
  open,
  onOpenChange,
  period,
  legalEntityName,
  onOpenEmployeeData,
  onInitialize,
  onStatusChange,
  onGoExport,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const base = "dashboard.personnel.hrCore.payroll";

  if (!period) return null;

  const periodLabel = `${t(`${base}.monthNames.${period.month}`)} ${period.year}`;
  const periodId = `${period.year}-${String(period.month).padStart(2, "0")}`;
  const statusLabel = t(`${base}.statusLabels.${period.status}`) || period.status;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={financeViewDialogContentClass} open={open}>
        <DialogHeader className={financeViewDialogHeaderClass}>
          <div className="flex flex-wrap items-start justify-between gap-3 pr-10">
            <div className="space-y-1.5">
              <DialogTitle className={financeViewDialogTitleClass}>{periodLabel}</DialogTitle>
              <DialogDescription>
                {t(`${base}.periods`)}
                {" · "}
                <span className="font-mono">{periodId}</span>
              </DialogDescription>
            </div>
            <Badge
              variant={payrollPeriodStatusBadgeVariant(period.status)}
              className="text-[0.65rem]"
            >
              {statusLabel}
            </Badge>
          </div>
        </DialogHeader>

        <ModalDialogBody>
          <div className={financeViewDialogFieldGridClass}>
            <FinanceViewDialogViewField
              label={t("common.id")}
              value={<span className="font-mono text-muted-foreground">{periodId}</span>}
            />
            <FinanceViewDialogViewField
              label={t(`${base}.periodsSection.cutoff`)}
              value={period.cutoff_date ? fmt.date(period.cutoff_date) : "—"}
            />
            {legalEntityName ? (
              <FinanceViewDialogViewField
                label={t(`${base}.periodsSection.employer`)}
                value={legalEntityName}
              />
            ) : null}
          </div>

          {period.status === "OPEN" || period.status === "REVIEW" || period.status === "APPROVED" ? (
            <div className="flex flex-wrap gap-2">
              {period.status === "OPEN" ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onInitialize(period)}
                  >
                    {t(`${base}.periodsSection.initEmployees`)}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onStatusChange(period.id, "REVIEW")}
                  >
                    {t(`${base}.periodsSection.toReview`)}
                  </Button>
                </>
              ) : null}
              {period.status === "REVIEW" ? (
                <>
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    onClick={() => onStatusChange(period.id, "APPROVED")}
                  >
                    {t(`${base}.periodsSection.approve`)}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onStatusChange(period.id, "OPEN")}
                  >
                    {t(`${base}.periodsSection.back`)}
                  </Button>
                </>
              ) : null}
              {period.status === "APPROVED" ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onGoExport(period)}
                >
                  {t(`${base}.periodsSection.exportBtn`)}
                </Button>
              ) : null}
            </div>
          ) : null}
        </ModalDialogBody>

        <DialogFooter className={financeViewDialogFooterClass}>
          <div className={financeViewDialogFooterActionsClass}>
            <FinanceViewDialogCloseButton onClick={() => onOpenChange(false)}>
              {t("common.close")}
            </FinanceViewDialogCloseButton>
            <FinanceViewDialogPrimaryButton onClick={() => onOpenEmployeeData(period)}>
              {t(`${base}.periodsSection.employeeData`)}
            </FinanceViewDialogPrimaryButton>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
