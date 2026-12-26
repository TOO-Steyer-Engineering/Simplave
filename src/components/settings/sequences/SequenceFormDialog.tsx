"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import { updateSequenceFromDialog } from "@/app/(main)/settings/modules/sequences/sequence-dialog-actions";
import type { SequenceSettingsModule } from "@/lib/sequences/constants";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  financePartyDialogContentClass,
  financePartyDialogFooterClass,
} from "@/components/finance/FinancePartyFormSections";
import { formDialogFormClass } from "@/lib/ui/dialog-form-patterns";
import type { SequenceFormInitial, SiteOption } from "@/lib/sequences/sequence-form-types";
import {
  sequenceFormFieldsFromInitial,
  SequenceFormFields,
  type SequenceFormFieldsState,
} from "./SequenceFormFields";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sequence: SequenceFormInitial | null;
  sites: SiteOption[];
  scopeMode: string | null;
  module: SequenceSettingsModule;
};

export function SequenceFormDialog({
  open,
  onOpenChange,
  sequence,
  sites,
  scopeMode,
  module,
}: Props) {
  const t = useT();
  const router = useRouter();
  const [form, setForm] = useState<SequenceFormFieldsState>(() =>
    sequenceFormFieldsFromInitial({
      name: "",
      description: null,
      format_prefix: null,
      format_infix: null,
      padding: 5,
      next_value: 1,
      reset_policy: "never",
      year: null,
      is_active: true,
      site_id: null,
    }),
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (open && sequence) {
      setForm(sequenceFormFieldsFromInitial(sequence));
      setError(null);
    }
  }, [open, sequence]);

  function resetAndClose() {
    setError(null);
    onOpenChange(false);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!sequence) return;
    const name = form.name.trim();
    if (!name) {
      setError(t("financeSequences.errorNameRequired"));
      return;
    }

    startTransition(async () => {
      const result = await updateSequenceFromDialog(sequence.id, {
        module,
        name,
        description: form.description.trim() || null,
        format_prefix: form.format_prefix,
        format_infix: form.format_infix,
        padding: parseInt(form.padding, 10),
        next_value: parseInt(form.next_value, 10),
        reset_policy: form.reset_policy,
        year:
          form.reset_policy === "yearly"
            ? parseInt(form.year, 10) || new Date().getFullYear()
            : null,
        is_active: form.is_active,
        site_id: form.site_id.trim() || null,
        counter_scope: form.counter_scope,
      });

      if (!result.ok) {
        const errKey =
          result.error === "name_required"
            ? t("financeSequences.errorNameRequired")
            : result.error === "forbidden"
              ? t("financeSequences.errorForbidden")
              : result.error;
        setError(errKey);
        return;
      }

      router.refresh();
      resetAndClose();
    });
  }

  if (!sequence) return null;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) resetAndClose();
        else onOpenChange(next);
      }}
    >
      <DialogContent className={financePartyDialogContentClass}>
        <DialogHeader className="shrink-0">
          <DialogTitle>{t("financeSequences.edit.dialogTitle")}</DialogTitle>
          <DialogDescription>{sequence.name}</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className={formDialogFormClass}>
          <ModalDialogBody variant="form">
            <SequenceFormFields
              sequenceType={sequence.type}
              hideResetPolicy={false}
              scopeMode={scopeMode}
              sites={sites}
              state={form}
              onChange={(patch) => setForm((p) => ({ ...p, ...patch }))}
              isCreate={false}
            />
            {error ? <p className="mt-3 text-sm text-destructive">{error}</p> : null}
          </ModalDialogBody>
          <DialogFooter className={financePartyDialogFooterClass}>
            <Button type="button" variant="outline" onClick={resetAndClose} disabled={isPending}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? t("common.saving") : t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
