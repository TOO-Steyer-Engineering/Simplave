"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n/I18nProvider";
import type { TimesheetScope } from "@/lib/self-service/timesheet-scope";
import { uploadSignedTimesheetPaperAction } from "./actions";
import { browserTimeZone } from "@/lib/regional/browser-time-zone";

const TS = "selfService.timesheet";

type Props = {
  open: boolean;
  onClose: () => void;
  employeeId: string;
  scope: TimesheetScope;
  customerId: string | null;
  periodYear: number;
  periodMonth: number;
  onUploaded: (warning?: string) => void;
};

export function TimesheetPaperUploadDialog({
  open,
  onClose,
  employeeId,
  scope,
  customerId,
  periodYear,
  periodMonth,
  onUploaded,
}: Props) {
  const { t } = useI18n();
  const [file, setFile] = React.useState<File | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setFile(null);
    setError(null);
    setSubmitting(false);
  }, [open]);

  async function handleSubmit() {
    if (!file) {
      setError(t(`${TS}.errors.emptyFile`));
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = "";
      for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
      const base64 = btoa(binary);

      const result = await uploadSignedTimesheetPaperAction({
        employeeId,
        scope,
        customerId,
        periodYear,
        periodMonth,
        fileBase64: base64,
        mimeType: file.type || "application/pdf",
        filename: file.name,
        timeZone: browserTimeZone(),
      });

      if (!result.ok) {
        const map: Record<string, string> = {
          INVALID_TYPE: t(`${TS}.errors.invalidType`),
          TOO_LARGE: t(`${TS}.errors.tooLarge`),
          EMPTY: t(`${TS}.errors.emptyFile`),
          NO_LINES: t(`${TS}.errors.noLines`),
          NO_CUSTOMER: t(`${TS}.errors.noCustomer`),
        };
        setError(map[result.code] ?? t(`${TS}.errors.uploadFailed`));
        return;
      }

      onUploaded(result.warning ? t(`${TS}.mirrorWarning`) : undefined);
      onClose();
    } catch {
      setError(t(`${TS}.errors.uploadFailed`));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (!next ? onClose() : undefined)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t(`${TS}.uploadPaperTitle`)}</DialogTitle>
        </DialogHeader>
        <ModalDialogBody>
          <p className="mb-3 text-sm text-muted-foreground">{t(`${TS}.uploadPaperHint`)}</p>
          <Field>
            <FieldLabel htmlFor="timesheet-paper-file">{t(`${TS}.uploadPaper`)}</FieldLabel>
            <Input
              key={open ? "open" : "closed"}
              id="timesheet-paper-file"
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              disabled={submitting}
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            {file ? (
              <p className="text-xs text-muted-foreground truncate" title={file.name}>
                {file.name}
              </p>
            ) : null}
          </Field>
          {error ? (
            <p className="mt-3 text-sm text-[var(--status-bad-fg)]" role="alert">
              {error}
            </p>
          ) : null}
        </ModalDialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
            {t(`${TS}.signDialog.cancel`)}
          </Button>
          <Button type="button" onClick={() => void handleSubmit()} disabled={submitting}>
            {submitting ? t("common.saving") : t(`${TS}.uploadPaper`)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
