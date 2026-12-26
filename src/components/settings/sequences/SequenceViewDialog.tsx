"use client";

import { Pencil } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import { buildSequencePreview } from "@/lib/sequences/preview";
import type { SequenceFormInitial } from "@/lib/sequences/sequence-form-types";
import { shortSequenceId } from "@/lib/sequences/sequence-form-types";
import { entityStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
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

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sequence: SequenceFormInitial | null;
  canConfigure: boolean;
  onEdit?: () => void;
};

export function SequenceViewDialog({
  open,
  onOpenChange,
  sequence,
  canConfigure,
  onEdit,
}: Props) {
  const t = useT();

  if (!sequence) return null;

  const typeLabel = (type: string) => {
    const lbl = t(`sequencesTypes.${type}`);
    return lbl === `sequencesTypes.${type}` ? type : lbl;
  };

  const preview = buildSequencePreview({
    format_prefix: sequence.format_prefix,
    format_infix: sequence.format_infix,
    padding: sequence.padding,
    next_value: sequence.next_value,
    year: sequence.year,
  });

  const resetLabel =
    sequence.reset_policy === "yearly"
      ? `${t("financeSequences.resetYearly")}${sequence.year ? ` (${sequence.year})` : ""}`
      : t("financeSequences.resetNever");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={financeViewDialogContentClass} open={open}>
        <DialogHeader className={financeViewDialogHeaderClass}>
          <div className="flex flex-wrap items-start justify-between gap-3 pr-10">
            <div className="space-y-1.5">
              <DialogTitle className={financeViewDialogTitleClass}>{sequence.name}</DialogTitle>
              <DialogDescription>
                {t("nav.financeSequences")}
                {" · "}
                {shortSequenceId(sequence.id)}
              </DialogDescription>
            </div>
            <Badge variant="secondary" className="text-[0.65rem]">
              {typeLabel(sequence.type)}
            </Badge>
          </div>
        </DialogHeader>

        <ModalDialogBody>
          <div className={financeViewDialogFieldGridClass}>
            <FinanceViewDialogViewField
              label={t("common.status")}
              value={
                <Badge
                  variant={entityStatusBadgeVariant(sequence.is_active ? "active" : "blocked")}
                  className="text-[0.65rem]"
                >
                  {sequence.is_active ? t("common.active") : t("common.inactive")}
                </Badge>
              }
            />
            <FinanceViewDialogViewField label={t("financeSequences.preview")} value={preview} />
            <FinanceViewDialogViewField
              label={t("financeSequences.prefix")}
              value={sequence.format_prefix || "—"}
            />
            <FinanceViewDialogViewField
              label={t("financeSequences.separator")}
              value={sequence.format_infix || "—"}
            />
            <FinanceViewDialogViewField label={t("financeSequences.padding")} value={String(sequence.padding)} />
            <FinanceViewDialogViewField
              label={t("financeSequences.nextValue")}
              value={String(sequence.next_value)}
            />
            <FinanceViewDialogViewField label={t("financeSequences.resetPolicy")} value={resetLabel} />
            {sequence.description ? (
              <FinanceViewDialogViewField
                className="sm:col-span-2"
                label={t("financeSequences.description")}
                value={sequence.description}
              />
            ) : null}
          </div>
        </ModalDialogBody>

        <DialogFooter className={cn(financeViewDialogFooterClass, "sm:justify-end")} bleed={false}>
          <div className={financeViewDialogFooterActionsClass}>
            <FinanceViewDialogCloseButton onClick={() => onOpenChange(false)}>
              {t("common.close")}
            </FinanceViewDialogCloseButton>
            {canConfigure && onEdit ? (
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
