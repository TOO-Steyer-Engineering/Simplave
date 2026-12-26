"use client";

import {
  cloneElement,
  type PointerEvent as ReactPointerEvent,
  type ReactElement,
} from "react";
import { createPortal } from "react-dom";
import { useT } from "@/i18n/useT";
import type { BudgetVsActualDetailRow } from "@/lib/finance/budget-vs-actual-detail-rows";
import {
  buildBudgetVsActualRowBreakdown,
  type BvaBreakdownLine,
  type BvaBreakdownMode,
} from "@/lib/finance/budget-vs-actual-row-breakdown";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { FinanceRowExplainButton } from "@/components/finance/FinanceRowExplainButton";
import {
  breakdownLinesFromBvaOrAfc,
  type FinanceRowAiContext,
} from "@/lib/finance/finance-row-ai-context";
import { useFinanceRowBreakdownHover } from "@/lib/finance/use-finance-row-breakdown-hover";
import { cn } from "@/lib/utils";

type Props = {
  groupRows: BudgetVsActualDetailRow[];
  mode: BvaBreakdownMode;
  periodHint?: string | null;
  rowLabel: string;
  scenarioName?: string | null;
  aiExplainEnabled?: boolean;
  children: ReactElement<{
    className?: string;
    children?: React.ReactNode;
    onPointerEnter?: (e: ReactPointerEvent) => void;
    onPointerMove?: (e: ReactPointerEvent) => void;
    onPointerLeave?: (e: ReactPointerEvent) => void;
  }>;
};

function BreakdownLineRow({ line }: { line: BvaBreakdownLine }) {
  if (line.sectionHeader) {
    return (
      <div className="border-t border-border/60 pt-2 first:border-t-0 first:pt-0">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          {line.label}
        </p>
      </div>
    );
  }

  if (line.noteBlock) {
    return (
      <div className={cn("space-y-0.5 text-xs", line.indent && "pl-2")}>
        <dt className="font-medium leading-snug text-muted-foreground">{line.label}</dt>
        <dd className="leading-snug text-foreground">{line.value}</dd>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex items-baseline justify-between gap-3 text-xs",
        line.indent && "pl-2",
        line.emphasis && "font-medium",
      )}
    >
      <dt className="min-w-0 shrink leading-snug">{line.label}</dt>
      {line.value ? (
        <dd
          className={cn(
            "shrink-0 text-right tabular-nums",
            line.emphasis && "font-semibold",
            line.expense && "text-[var(--status-bad-fg)]",
            !line.expense && line.emphasis && "text-foreground",
          )}
        >
          {line.value}
        </dd>
      ) : null}
    </div>
  );
}

export function BudgetVsActualRowBreakdownHover({
  groupRows,
  mode,
  periodHint,
  rowLabel,
  scenarioName,
  aiExplainEnabled = false,
  children,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const { open, popupStyle, popupTransformClass, bindRowHover, bindPopupHover, closeNow } =
    useFinanceRowBreakdownHover();

  const formatCurrency = (minor: bigint, currency: string) =>
    fmt.currency(Number(minor), currency);

  const breakdown = buildBudgetVsActualRowBreakdown(
    groupRows,
    mode,
    {
      sectionCompareRevenue: t("finance.budgetVsActual.breakdownSectionCompareRevenue"),
      sectionCompareExpense: t("finance.budgetVsActual.breakdownSectionCompareExpense"),
      sectionContext: t("finance.budgetVsActual.breakdownSectionContext"),
      planRevenue: t("finance.budgetVsActual.breakdownPlanRevenue"),
      planExpense: t("finance.budgetVsActual.breakdownPlanExpense"),
      planNet: t("finance.budgetVsActual.breakdownPlanNet"),
      actualForCompareInvoice: t("finance.budgetVsActual.breakdownActualInvoice"),
      actualForCompareCash: t("finance.budgetVsActual.breakdownActualCash"),
      actualForCompareVendorAp: t("finance.budgetVsActual.breakdownActualVendorAp"),
      actualForCompareFepr: t("finance.budgetVsActual.breakdownActualFepr"),
      varianceInvoice: t("finance.budgetVsActual.breakdownVarianceInvoice"),
      varianceExpense: t("finance.budgetVsActual.breakdownVarianceExpense"),
      variancePct:
        mode === "vendor_ap" || mode === "fepr"
          ? t("finance.budgetVsActual.breakdownVariancePctExpense")
          : t("finance.budgetVsActual.breakdownVariancePct"),
      pipeline: t("finance.budgetVsActual.colPipeline"),
      actualCash: t("finance.budgetVsActual.colActualCash"),
      actualVendorAp: t("finance.budgetVsActual.colActualVendorAp"),
      vendorLine: t("finance.budgetVsActual.breakdownVendorLine"),
      employeeLine: t("finance.budgetVsActual.breakdownEmployeeLine"),
      planRevenueRemark: t("finance.budgetVsActual.breakdownPlanRevenueRemark"),
      planExpenseRemark: t("finance.budgetVsActual.breakdownPlanExpenseRemark"),
    },
    formatCurrency,
  );

  const modeLabel =
    mode === "invoice"
      ? t("finance.budgetVsActual.actualModeInvoice")
      : mode === "cash"
        ? t("finance.budgetVsActual.actualModeCash")
        : mode === "vendor_ap"
          ? t("finance.budgetVsActual.actualModeVendorAp")
          : t("finance.budgetVsActual.actualModeFepr");

  const aiContext: FinanceRowAiContext = {
    view: "budget_vs_actual",
    rowLabel,
    periodHint: periodHint ?? undefined,
    mode: modeLabel,
    scenarioName: scenarioName?.trim() || undefined,
    breakdownLines: breakdownLinesFromBvaOrAfc(breakdown),
  };

  if (breakdown.length === 0) {
    return children;
  }

  const currency = groupRows[0]?.currency_code;
  const rowHover = bindRowHover({
    onPointerEnter: children.props.onPointerEnter,
    onPointerMove: children.props.onPointerMove,
    onPointerLeave: children.props.onPointerLeave,
  });
  const popupHover = bindPopupHover();

  const rowProps = {
    className: cn("cursor-help", children.props.className),
    "aria-label": t("finance.budgetVsActual.breakdownAria", { label: rowLabel }),
    ref: rowHover.ref,
    onPointerEnter: rowHover.onPointerEnter,
    onPointerMove: rowHover.onPointerMove,
    onPointerLeave: rowHover.onPointerLeave,
  };

  const popup =
    open && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={popupHover.ref}
            role="dialog"
            aria-label={t("finance.budgetVsActual.breakdownTitle")}
            className={cn(
              "pointer-events-auto fixed z-[100] w-80 max-w-[calc(100vw-2rem)] rounded-[5px] bg-popover text-sm text-popover-foreground shadow-lg ring-1 ring-foreground/10",
              popupTransformClass,
              popupStyle.maxHeight != null && "overscroll-contain",
              "animate-in fade-in-0 zoom-in-95 duration-100",
            )}
            style={popupStyle}
            onPointerEnter={popupHover.onPointerEnter}
            onPointerLeave={popupHover.onPointerLeave}
          >
            <div className="space-y-3 p-3">
              <div>
                <p className="text-sm font-semibold leading-snug">
                  {t("finance.budgetVsActual.breakdownTitle")}
                </p>
                {periodHint ? (
                  <p className="mt-0.5 text-xs text-muted-foreground">{periodHint}</p>
                ) : null}
                {currency ? (
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {t("finance.budgetVsActual.breakdownCurrency", { code: currency })}
                  </p>
                ) : null}
              </div>
              <FinanceRowExplainButton
                context={aiContext}
                disabled={!aiExplainEnabled}
                onBeforeExplain={closeNow}
              />
              <dl className="space-y-1.5">
                {breakdown.map((line, idx) => (
                  <BreakdownLineRow key={`${line.label}-${idx}`} line={line} />
                ))}
              </dl>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      {cloneElement(children, rowProps)}
      {popup}
    </>
  );
}
