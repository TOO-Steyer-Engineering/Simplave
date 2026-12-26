"use client";

import * as React from "react";
import { FileText, Sparkles } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Spinner } from "@/components/ui/spinner";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  formDialogFooterClass,
  formDialogFormClass,
  formDialogSingleColumnClass,
  modalDialogPrimaryCtaClass,
} from "@/lib/ui/dialog-form-patterns";
import { useI18n } from "@/i18n/I18nProvider";
import { summarizeUploadedDocumentAction } from "@/lib/ai/document-summarize-actions.server";

const NS = "dashboard.documentSummarize";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  aiEnabled: boolean;
  ocrReady: boolean;
};

export function DocumentSummarizeDialog({ open, onOpenChange, aiEnabled, ocrReady }: Props) {
  const { t } = useI18n();
  const [file, setFile] = React.useState<File | null>(null);
  const [question, setQuestion] = React.useState("");
  const [summary, setSummary] = React.useState<string | null>(null);
  const [meta, setMeta] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!open) {
      setFile(null);
      setQuestion("");
      setSummary(null);
      setMeta(null);
      setError(null);
      setBusy(false);
    }
  }, [open]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!file || busy) return;
    setBusy(true);
    setError(null);
    setSummary(null);
    setMeta(null);
    try {
      const formData = new FormData();
      formData.set("file", file);
      if (question.trim()) formData.set("question", question.trim());
      const result = await summarizeUploadedDocumentAction(formData);
      if (!result.ok) {
        setError(t(`${NS}.errors.${result.error}`));
        return;
      }
      setSummary(result.summary);
      setMeta(
        t(`${NS}.meta`, {
          method: result.extractMethod,
          pages: String(result.pageCount),
          model: result.model,
        }),
      );
    } catch {
      setError(t(`${NS}.errors.unknown`));
    } finally {
      setBusy(false);
    }
  };

  return (
    <CreateSideSheet open={open} onOpenChange={onOpenChange}>
      <SheetHeader>
        <SheetTitle>{t(`${NS}.title`)}</SheetTitle>
        <SheetDescription>{t(`${NS}.description`)}</SheetDescription>
      </SheetHeader>
      <ModalDialogBody>
        {!aiEnabled ? (
          <Alert>
            <AlertTitle>{t(`${NS}.aiDisabledTitle`)}</AlertTitle>
            <AlertDescription>{t(`${NS}.aiDisabledBody`)}</AlertDescription>
          </Alert>
        ) : null}
        {!ocrReady ? (
          <Alert>
            <AlertTitle>{t(`${NS}.ocrMissingTitle`)}</AlertTitle>
            <AlertDescription>{t(`${NS}.ocrMissingBody`)}</AlertDescription>
          </Alert>
        ) : null}

        <form onSubmit={(e) => void handleSubmit(e)} className={formDialogFormClass}>
          <div className={formDialogSingleColumnClass}>
            <div className="space-y-2">
              <Label htmlFor="document-summarize-file">{t(`${NS}.fileLabel`)}</Label>
              <Input
                id="document-summarize-file"
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                disabled={busy || !aiEnabled}
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
              <p className="text-xs text-muted-foreground">{t(`${NS}.fileHint`)}</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="document-summarize-question">{t(`${NS}.questionLabel`)}</Label>
              <Textarea
                id="document-summarize-question"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={t(`${NS}.questionPlaceholder`)}
                rows={3}
                disabled={busy || !aiEnabled}
              />
            </div>

            {error ? (
              <Alert variant="destructive">
                <AlertTitle>{t(`${NS}.errorTitle`)}</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}

            {summary ? (
              <div className="space-y-2 rounded-lg border bg-muted/30 p-4">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Sparkles className="size-4" />
                  {t(`${NS}.resultTitle`)}
                </div>
                {meta ? <p className="text-[11px] text-muted-foreground">{meta}</p> : null}
                <div className="whitespace-pre-wrap text-sm leading-relaxed">{summary}</div>
              </div>
            ) : null}
          </div>

          <SheetFooter className={formDialogFooterClass}>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
              {t(`${NS}.close`)}
            </Button>
            <Button
              type="submit"
              className={modalDialogPrimaryCtaClass}
              disabled={!file || busy || !aiEnabled}
            >
              {busy ? (
                <>
                  <Spinner className="mr-2 size-4" />
                  {t(`${NS}.working`)}
                </>
              ) : (
                <>
                  <FileText className="mr-2 size-4" />
                  {t(`${NS}.submit`)}
                </>
              )}
            </Button>
          </SheetFooter>
        </form>
      </ModalDialogBody>
    </CreateSideSheet>
  );
}
