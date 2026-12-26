"use client";

import Link from "next/link";
import * as React from "react";
import { ChevronLeft, Pencil } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";
import { projectStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import {
  ModalDialogBody,
  financeViewDialogContentClass,
  financeViewDialogFieldGridClass,
  financeViewDialogFooterActionsClass,
  financeViewDialogFooterClass,
  financeViewDialogHeaderClass,
  financeViewDialogSiteLogBodyClass,
  financeViewDialogTitleClass,
  FinanceViewDialogCloseButton,
  FinanceViewDialogLinkButton,
  FinanceViewDialogPrimaryButton,
  FinanceViewDialogViewField,
  FINANCE_VIEW_DIALOG_BUTTON_SIZE,
} from "@/components/finance/FinanceViewDialogParts";
import type { ProjectFormInitial } from "./ProjectFormDialog";
import { ProjectTimelinePanel } from "./ProjectTimelinePanel";
import { ProjectBudgetHoursPanel } from "./ProjectBudgetHoursPanel";
import { ProjectSiteLogPanel } from "./site-log/ProjectSiteLogPanel";
import type { SiteLogPanelActionFooter } from "./site-log/ProjectSiteLogPanel";
import { OrgChartDialog } from "./OrgChartDialog";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: ProjectFormInitial | null;
  canWrite?: boolean;
  canSiteLogRead?: boolean;
  canSiteLogWrite?: boolean;
  canSiteLogManagePlan?: boolean;
  onEdit?: () => void;
  /** Öffnet direkt die Bautagebuch-Ansicht im Dialog. */
  initialSiteLogOpen?: boolean;
};

function formatDate(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString();
}

export function ProjectViewDialog({
  open,
  onOpenChange,
  project,
  canWrite = false,
  canSiteLogRead = true,
  canSiteLogWrite = false,
  canSiteLogManagePlan = false,
  onEdit,
  initialSiteLogOpen = false,
}: Props) {
  const t = useT();
  const [siteLogOpen, setSiteLogOpen] = React.useState(initialSiteLogOpen);
  const [orgChartOpen, setOrgChartOpen] = React.useState(false);
  const [siteLogActionFooter, setSiteLogActionFooter] =
    React.useState<SiteLogPanelActionFooter | null>(null);

  React.useEffect(() => {
    if (open) {
      setSiteLogOpen(initialSiteLogOpen);
      setOrgChartOpen(false);
    }
  }, [open, initialSiteLogOpen, project?.id]);

  if (!project) return null;

  const statusLabels: Record<string, string> = {
    ACTIVE: t("dashboard.overview.projectStatus.active"),
    COMPLETED: t("dashboard.overview.projectStatus.completed"),
    ON_HOLD: t("dashboard.overview.projectStatus.onHold"),
    CANCELLED: t("dashboard.overview.projectStatus.cancelled"),
    ARCHIVED: t("dashboard.overview.projectStatus.archived"),
  };
  const displayStatus = project.status ?? (project.is_active ? "ACTIVE" : "ARCHIVED");
  const detailHref = `/dashboard/projects/${project.id}`;

  function handleDialogOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setSiteLogOpen(false);
      setOrgChartOpen(false);
      setSiteLogActionFooter(null);
    }
    onOpenChange(nextOpen);
  }

  return (
    <>
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent className={financeViewDialogContentClass} open={open}>
        {siteLogOpen && canSiteLogRead ? (
          <>
            <DialogHeader className={financeViewDialogHeaderClass}>
              <div className="flex flex-wrap items-start gap-3 pr-10">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="shrink-0"
                  aria-label={t("projects.siteLog.backToProject")}
                  onClick={() => setSiteLogOpen(false)}
                >
                  <ChevronLeft aria-hidden />
                </Button>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <DialogTitle className={financeViewDialogTitleClass}>
                    {t("projects.siteLog.title")}
                  </DialogTitle>
                  <DialogDescription>
                    {project.name}
                    {" · "}
                    {t("projects.siteLog.subtitle")}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <ModalDialogBody centered={false} className={financeViewDialogSiteLogBodyClass}>
              <ProjectSiteLogPanel
                active={siteLogOpen}
                projectId={project.id}
                canRead={canSiteLogRead}
                canWrite={canSiteLogWrite}
                canManagePlan={canSiteLogManagePlan}
                onActionFooterChange={setSiteLogActionFooter}
              />
            </ModalDialogBody>

            <DialogFooter className={financeViewDialogFooterClass} bleed={false}>
              <div className={cn(financeViewDialogFooterActionsClass, "w-full justify-end")}>
                {siteLogActionFooter ? (
                  <Button
                    type="button"
                    variant="default"
                    size={FINANCE_VIEW_DIALOG_BUTTON_SIZE}
                    disabled={siteLogActionFooter.disabled}
                    onClick={siteLogActionFooter.onClick}
                  >
                    {siteLogActionFooter.label}
                  </Button>
                ) : null}
                <FinanceViewDialogCloseButton onClick={() => handleDialogOpenChange(false)}>
                  {t("common.close")}
                </FinanceViewDialogCloseButton>
              </div>
            </DialogFooter>
          </>
        ) : (
          <>
        <DialogHeader className={financeViewDialogHeaderClass}>
          <div className="flex flex-wrap items-start justify-between gap-3 pr-10">
            <div className="space-y-1.5">
              <DialogTitle className={financeViewDialogTitleClass}>{project.name}</DialogTitle>
              <DialogDescription>
                {t("projects.title")}
                {" · "}
                {t("projects.view.readOnly")}
              </DialogDescription>
            </div>
            <Badge variant={projectStatusBadgeVariant(displayStatus)}>
              {statusLabels[displayStatus] ?? displayStatus}
            </Badge>
          </div>
        </DialogHeader>

        <ModalDialogBody>
          <section className={financeViewDialogFieldGridClass}>
            <FinanceViewDialogViewField label={t("common.id")} value={project.code} />
            <FinanceViewDialogViewField label={t("common.name")} value={project.name} />
            <FinanceViewDialogViewField
              label={t("dashboard.personnel.hrCore.projects.form.customerLabel")}
              value={project.customer_name}
            />
            <FinanceViewDialogViewField
              label={t("company.legalEntitySelector.label")}
              value={project.legal_entity_name}
            />
            <FinanceViewDialogViewField
              label={t("dashboard.personnel.hrCore.projects.form.startDateLabel")}
              value={formatDate(project.start_date)}
            />
            <FinanceViewDialogViewField
              label={t("dashboard.personnel.hrCore.projects.form.endDateLabel")}
              value={formatDate(project.end_date)}
            />
            <FinanceViewDialogViewField
              label={t("dashboard.personnel.hrCore.projects.form.actualStartDateLabel")}
              value={formatDate(project.actual_start_date ?? null)}
            />
            <FinanceViewDialogViewField
              label={t("dashboard.personnel.hrCore.projects.form.actualEndDateLabel")}
              value={formatDate(project.actual_end_date ?? null)}
            />
          </section>
          <ProjectTimelinePanel
            plannedStart={project.start_date}
            plannedEnd={project.end_date}
            actualStart={project.actual_start_date}
            actualEnd={project.actual_end_date}
            ariaLabel={project.name}
          />
          <ProjectBudgetHoursPanel
            projectId={project.id}
            budgetHours={project.budget_hours}
            bookedHours={project.booked_hours}
            projectName={project.name}
          />
          <section className={financeViewDialogFieldGridClass}>
            <FinanceViewDialogViewField
              label={t("dashboard.personnel.hrCore.projects.form.billableLabel")}
              value={project.is_billable ? t("common.yes") : t("common.no")}
            />
            <FinanceViewDialogViewField
              label={t("projects.form.activeLabel")}
              value={project.is_active ? t("common.yes") : t("common.no")}
            />
            <FinanceViewDialogViewField
              label={t("projects.form.linkOffer")}
              value={
                project.linked_offer_id
                  ? (
                    <Link
                      href={`/dashboard/finance/finance-core-offers/${project.linked_offer_id}`}
                      className="ui-link"
                    >
                      {project.linked_offer_label ?? project.linked_offer_id}
                    </Link>
                  )
                  : null
              }
            />
            <FinanceViewDialogViewField
              label={t("projects.form.linkOrder")}
              value={
                project.linked_order_id
                  ? (
                    <Link
                      href={`/dashboard/finance/finance-core-orders/${project.linked_order_id}`}
                      className="ui-link"
                    >
                      {project.linked_order_label ?? project.linked_order_id}
                    </Link>
                  )
                  : null
              }
            />
          </section>
          {project.description ? (
            <section className="space-y-1.5">
              <h3 className="text-sm font-semibold">{t("projects.form.descriptionLabel")}</h3>
              <p className="text-sm leading-relaxed">{project.description}</p>
            </section>
          ) : null}
        </ModalDialogBody>

        <DialogFooter
          className={cn(financeViewDialogFooterClass, "sm:justify-between")}
          bleed={false}
        >
          <div className="flex flex-wrap gap-2">
            <FinanceViewDialogLinkButton href={detailHref}>
              {t("projects.view.openFullDetail")}
            </FinanceViewDialogLinkButton>
            {canSiteLogRead && project ? (
              <Button type="button" variant="outline" size="sm" onClick={() => setSiteLogOpen(true)}>
                {t("projects.siteLog.open")}
              </Button>
            ) : null}
            {project ? (
              <Button type="button" variant="outline" size="sm" onClick={() => setOrgChartOpen(true)}>
                {t("org.showChart")}
              </Button>
            ) : null}
          </div>
          <div className={financeViewDialogFooterActionsClass}>
            <FinanceViewDialogCloseButton onClick={() => handleDialogOpenChange(false)}>
              {t("common.close")}
            </FinanceViewDialogCloseButton>
            {canWrite && onEdit ? (
              <FinanceViewDialogPrimaryButton onClick={onEdit} icon={<Pencil aria-hidden />}>
                {t("common.edit")}
              </FinanceViewDialogPrimaryButton>
            ) : null}
          </div>
        </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
    {project ? (
      <OrgChartDialog
        open={orgChartOpen}
        onOpenChange={setOrgChartOpen}
        initialProjectId={project.id}
      />
    ) : null}
    </>
  );
}
