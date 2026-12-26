"use client";
import { NativeSelect } from "@/components/ui/native-select";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import { useT } from "@/i18n/useT";
import { createSequenceFromDialog } from "@/app/(main)/settings/modules/sequences/sequence-dialog-actions";
import {
  PROJECT_SEQUENCE_TYPES,
  sequenceTypesForModule,
  type SequenceSettingsModule,
} from "@/lib/sequences/constants";
import { financePartyDialogFooterClass } from "@/components/finance/FinancePartyFormSections";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formDialogControlClass, formDialogSingleColumnClass } from "@/lib/ui/dialog-form-patterns";
import type { SiteOption } from "@/lib/sequences/sequence-form-types";
import {
  emptySequenceFormFieldsState,
  SequenceFormFields,
  type SequenceFormFieldsState,
} from "./SequenceFormFields";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sites: SiteOption[];
  scopeMode: string | null;
  module: SequenceSettingsModule;
};

export function SequenceCreateDialog({ open, onOpenChange, sites, scopeMode, module }: Props) {
  const t = useT();
  const router = useRouter();
  const allowedTypes = sequenceTypesForModule(module);
  const defaultType = allowedTypes[0] ?? PROJECT_SEQUENCE_TYPES[0];
  const [sequenceType, setSequenceType] = useState<string>(defaultType);
  const [form, setForm] = useState<SequenceFormFieldsState>(() =>
    emptySequenceFormFieldsState(defaultType),
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (open) {
      const types = sequenceTypesForModule(module);
      const initialType = types[0] ?? PROJECT_SEQUENCE_TYPES[0];
      setSequenceType(initialType);
      setForm(emptySequenceFormFieldsState(initialType));
      setError(null);
    }
  }, [open, module]);

  function resetAndClose() {
    setError(null);
    onOpenChange(false);
  }

  function onTypeChange(nextType: string) {
    setSequenceType(nextType);
    setForm(emptySequenceFormFieldsState(nextType));
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) {
      setError(t("financeSequences.errorNameRequired"));
      return;
    }

    startTransition(async () => {
      const result = await createSequenceFromDialog({
        module,
        type: sequenceType,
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
            : result.error === "invalid_type"
              ? t("financeSequences.errorInvalidType")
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

  const typeLabel = (type: string) => {
    const lbl = t(`sequencesTypes.${type}`);
    return lbl === `sequencesTypes.${type}` ? type : lbl;
  };

  const showDocumentTypeSelect = allowedTypes.length > 1;

  return (
    <CreateSideSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) resetAndClose();
        else onOpenChange(next);
      }}
    >
      <SheetHeader className="shrink-0">
        <SheetTitle>{t("financeSequences.create.dialogTitle")}</SheetTitle>
        <SheetDescription>{t("financeSequences.create.dialogDescription")}</SheetDescription>
      </SheetHeader>
      <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <ModalDialogBody variant="form" inset="sheet" innerClassName="gap-3">
          {showDocumentTypeSelect ? (
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">{t("financeSequences.form.documentType")}</span>
              <NativeSelect
                value={sequenceType}
                onChange={(e) => onTypeChange(e.target.value)}
                className={formDialogControlClass}
              >
                {allowedTypes.map((tp) => (
                  <option key={tp} value={tp}>{typeLabel(tp)}</option>
                ))}
              </NativeSelect>
            </label>
          ) : null}
          <SequenceFormFields
            sequenceType={sequenceType}
            hideResetPolicy={false}
            scopeMode={scopeMode}
            sites={sites}
            state={form}
            onChange={(patch) => setForm((p) => ({ ...p, ...patch }))}
            isCreate
            presetType={sequenceType}
            className={formDialogSingleColumnClass}
          />
          {error ? <p className="mt-3 text-sm text-destructive">{error}</p> : null}
        </ModalDialogBody>
        <SheetFooter className={financePartyDialogFooterClass}>
          <Button type="button" variant="outline" onClick={resetAndClose} disabled={isPending}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? t("common.saving") : t("common.create")}
          </Button>
        </SheetFooter>
      </form>
    </CreateSideSheet>
  );
}
