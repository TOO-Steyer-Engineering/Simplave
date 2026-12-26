"use client";

import Link from "next/link";
import { Pencil } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ModalDialogBody,
  financeViewDialogContentClass,
  financeViewDialogFieldGridClass,
  financeViewDialogFooterActionsClass,
  financeViewDialogFooterClass,
  financeViewDialogHeaderClass,
  financeViewDialogTitleClass,
  FinanceViewDialogCloseButton,
  FinanceViewDialogLinkButton,
  FinanceViewDialogPrimaryButton,
  FinanceViewDialogViewField,
} from "@/components/finance/FinanceViewDialogParts";
import { CrmScoreBandBadge } from "@/app/(main)/dashboard/crm/CrmDashboardClient";
import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/useT";
import type {
  CrmLeadFormInitial,
  CrmLeadStatus,
  CrmOwnerOption,
  CrmPipelineStage,
  CrmScoreBand,
} from "@/lib/crm/types";
import { Routes } from "@/lib/routes";

type Props = {
  open: boolean;
  lead: CrmLeadFormInitial | null;
  stages: CrmPipelineStage[];
  ownerOptions: CrmOwnerOption[];
  onClose: () => void;
  onEdit: () => void;
  canWrite: boolean;
  score?: number | null;
  scoreBand?: CrmScoreBand | null;
  status?: CrmLeadStatus | null;
};

export function LeadViewDialog({
  open,
  lead,
  stages,
  ownerOptions,
  onClose,
  onEdit,
  canWrite,
  score,
  scoreBand,
  status,
}: Props) {
  const t = useT();
  if (!lead) return null;

  const owner = ownerOptions.find((o) => o.user_id === lead.owner_user_id)?.label ?? "—";
  const stage = stages.find((s) => s.id === lead.stage_id)?.label ?? "—";

  function formatDate(value: string): string {
    if (!value) return "—";
    const d = new Date(`${value}T12:00:00`);
    if (Number.isNaN(d.getTime())) return value;
    return d.toLocaleDateString();
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className={financeViewDialogContentClass} open={open}>
        <DialogHeader className={financeViewDialogHeaderClass}>
          <div className="space-y-1.5 pr-10">
            <DialogTitle className={financeViewDialogTitleClass}>{lead.company}</DialogTitle>
            <DialogDescription>{t("crm.leads.viewDescription")}</DialogDescription>
          </div>
        </DialogHeader>

        <ModalDialogBody>
          <div className={financeViewDialogFieldGridClass}>
            <FinanceViewDialogViewField label={t("crm.leads.contact")} value={lead.contact_name || "—"} />
            <FinanceViewDialogViewField label={t("crm.leads.email")} value={lead.email || "—"} />
            <FinanceViewDialogViewField label={t("crm.leads.phone")} value={lead.phone || "—"} />
            <FinanceViewDialogViewField label={t("crm.leads.industry")} value={lead.industry || "—"} />
            <FinanceViewDialogViewField label={t("crm.leads.location")} value={lead.location || "—"} />
            <FinanceViewDialogViewField
              label={t("crm.leads.inquiryDate")}
              value={formatDate(lead.inquiry_date)}
            />
            <FinanceViewDialogViewField label={t("crm.leads.owner")} value={owner} />
            <FinanceViewDialogViewField
              label={t("crm.leads.source")}
              value={t(`crm.source.${lead.source}`)}
            />
            <FinanceViewDialogViewField label={t("crm.leads.stage")} value={stage} />
            {score != null && scoreBand ? (
              <FinanceViewDialogViewField
                label={t("crm.leads.score")}
                value={
                  <span className="inline-flex items-center gap-2">
                    <CrmScoreBandBadge band={scoreBand} />
                    {score} {t("crm.leads.points")}
                  </span>
                }
              />
            ) : null}
            {status ? (
              <FinanceViewDialogViewField
                label={t("common.status")}
                value={<Badge>{t(`crm.status.${status}`)}</Badge>}
              />
            ) : null}
            <FinanceViewDialogViewField
              label={t("crm.leads.priority")}
              value={t(`crm.priority.${lead.priority}`)}
            />
            {lead.notes ? (
              <FinanceViewDialogViewField
                className="sm:col-span-2"
                label={t("crm.leads.notes")}
                value={lead.notes}
              />
            ) : null}
          </div>
        </ModalDialogBody>

        <DialogFooter className={financeViewDialogFooterClass} bleed={false}>
          <div className={financeViewDialogFooterActionsClass}>
            {lead.id ? (
              <FinanceViewDialogLinkButton href={Routes.crm.lead(lead.id)}>
                {t("crm.leads.openFullPage")}
              </FinanceViewDialogLinkButton>
            ) : null}
            <FinanceViewDialogCloseButton onClick={onClose}>
              {t("common.close")}
            </FinanceViewDialogCloseButton>
            {canWrite ? (
              <FinanceViewDialogPrimaryButton onClick={onEdit} icon={<Pencil aria-hidden />}>
                {t("common.edit")}
              </FinanceViewDialogPrimaryButton>
            ) : null}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
