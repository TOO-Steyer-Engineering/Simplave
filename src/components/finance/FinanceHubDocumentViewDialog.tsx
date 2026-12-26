"use client";

import { ExternalLink, Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/useT";
import { financeDocumentStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import type { FinanceHubDocumentViewData } from "@/lib/finance/finance-hub-document-list-types";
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
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  view: FinanceHubDocumentViewData | null;
  canWrite?: boolean;
};

export function FinanceHubDocumentViewDialog({ open, onOpenChange, view, canWrite = false }: Props) {
  const t = useT();
  const router = useRouter();

  if (!view) return null;

  const statusLabel =
    t(`${view.statusLabelPrefix}${view.status}`) === `${view.statusLabelPrefix}${view.status}`
      ? view.status
      : t(`${view.statusLabelPrefix}${view.status}`);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={financeViewDialogContentClass} open={open}>
        <DialogHeader className={financeViewDialogHeaderClass}>
          <div className="flex flex-wrap items-start justify-between gap-3 pr-10">
            <div className="space-y-1.5">
              <DialogTitle className={financeViewDialogTitleClass}>{view.displayName}</DialogTitle>
              <DialogDescription>
                {t(view.titleKey)}
                {" · "}
                {view.documentNumber}
              </DialogDescription>
            </div>
            <Badge variant={financeDocumentStatusBadgeVariant(view.status)}>{statusLabel}</Badge>
          </div>
        </DialogHeader>

        <ModalDialogBody>
          <div className={financeViewDialogFieldGridClass}>
            {view.fields.map((field) => (
              <FinanceViewDialogViewField key={field.labelKey} label={t(field.labelKey)} value={field.value} />
            ))}
          </div>
        </ModalDialogBody>

        <DialogFooter
          className={cn(financeViewDialogFooterClass, "sm:justify-between")}
          bleed={false}
        >
          <FinanceViewDialogLinkButton
            href={view.detailHref}
            icon={<ExternalLink aria-hidden />}
          >
            {t("financeDocumentDetail.openFullPage")}
          </FinanceViewDialogLinkButton>
          <div className={financeViewDialogFooterActionsClass}>
            {canWrite ? (
              <FinanceViewDialogPrimaryButton
                onClick={() => {
                  onOpenChange(false);
                  router.push(view.detailHref);
                }}
                icon={<Pencil aria-hidden />}
              >
                {t("common.edit")}
              </FinanceViewDialogPrimaryButton>
            ) : null}
            <FinanceViewDialogCloseButton onClick={() => onOpenChange(false)}>
              {t("common.close")}
            </FinanceViewDialogCloseButton>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
