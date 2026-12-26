"use client";

import * as React from "react";
import { OrgChartSkeleton } from "@/components/ui/loading-skeletons";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  FinanceViewDialogCloseButton,
  financeViewDialogContentClass,
  financeViewDialogFooterClass,
  financeViewDialogHeaderClass,
  financeViewDialogSiteLogBodyClass,
  financeViewDialogTitleClass,
} from "@/components/finance/FinanceViewDialogParts";
import { OrgChartClient } from "@/app/(main)/dashboard/org/chart/OrgChartClient";
import { loadOrgChartContextAction } from "@/app/(main)/dashboard/org/chart/_actions/load-org-chart-context-action";
import type { OrgChartContext } from "@/app/(main)/dashboard/org/chart/_lib/org-chart-types";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Vorausgewählter Projektfilter (leer = alle Projekte). */
  initialProjectId?: string;
};

export function OrgChartDialog({ open, onOpenChange, initialProjectId = "" }: Props) {
  const t = useT();
  const [context, setContext] = React.useState<OrgChartContext | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) {
      setContext(null);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    void loadOrgChartContextAction().then((result) => {
      if (cancelled) return;
      setLoading(false);
      if (!result.ok) {
        setError(t("orgChart.toast.error"));
        return;
      }
      setContext(result.context);
    });

    return () => {
      cancelled = true;
    };
  }, [open, t]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={financeViewDialogContentClass}
        open={open}
      >
        <DialogHeader className={financeViewDialogHeaderClass}>
          <DialogTitle className={financeViewDialogTitleClass}>{t("orgChart.title")}</DialogTitle>
          <DialogDescription>{t("orgChart.subtitle")}</DialogDescription>
        </DialogHeader>

        <div className={cn(financeViewDialogSiteLogBodyClass, "min-h-[min(68vh,720px)]")}>
          {loading ? (
            <OrgChartSkeleton className="flex flex-1 items-center justify-center" />
          ) : error ? (
            <p className="px-6 py-5 text-sm text-[var(--status-bad-fg)]">{error}</p>
          ) : context ? (
            <OrgChartClient
              departments={context.departments}
              people={context.people}
              projects={context.projects}
              canEdit={context.canEdit}
              canOpenHr={context.canOpenHr}
              initialProjectId={initialProjectId}
              embedded
            />
          ) : null}
        </div>

        <DialogFooter className={financeViewDialogFooterClass} bleed={false}>
          <FinanceViewDialogCloseButton onClick={() => onOpenChange(false)}>
            {t("common.close")}
          </FinanceViewDialogCloseButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
