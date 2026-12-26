"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Send } from "lucide-react";

import { SupportAttachmentPicker } from "@/components/support/SupportAttachmentPicker";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import { Button } from "@/components/ui/button";
import { Message, MessageContent } from "@/components/ui/message";
import { MessageScroller } from "@/components/ui/message-scroller";
import { Textarea } from "@/components/ui/textarea";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useI18n } from "@/i18n/I18nProvider";
import { Routes } from "@/lib/routes";
import { useOpenSupportTicket } from "@/lib/support/support-ticket-dialog-context";
import { formDialogFooterClass, formDialogFormClass } from "@/lib/ui/dialog-form-patterns";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialMessage?: string;
  ticketType?: string;
  ticketModule?: string;
};

export function SupportTicketCreateDialog({
  open,
  onOpenChange,
  initialMessage = "",
  ticketType = "question",
  ticketModule = "other",
}: Props) {
  const { t } = useI18n();
  const router = useRouter();
  const openSupportTicket = useOpenSupportTicket();
  const [message, setMessage] = useState(initialMessage);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (open) {
      setMessage(initialMessage);
      setFiles([]);
      setError(null);
    }
  }, [open, initialMessage]);

  const canSubmit = message.trim().length > 0 || files.length > 0;
  const previewText = message.trim() || t("support.tickets.create.preview_placeholder");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);

    startTransition(async () => {
      const formData = new FormData();
      formData.set("body", message.trim());
      formData.set("type", ticketType);
      formData.set("module", ticketModule);
      for (const file of files) formData.append("files", file);

      const res = await fetch("/api/support/tickets", { method: "POST", body: formData });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "create_failed");
        return;
      }

      const data = (await res.json()) as { ticketId: string };
      onOpenChange(false);
      if (data.ticketId) {
        openSupportTicket(data.ticketId);
      } else {
        router.push(Routes.support.tickets);
      }
    });
  };

  return (
    <CreateSideSheet open={open} onOpenChange={onOpenChange}>
      <SheetHeader className="shrink-0">
        <SheetTitle>{t("support.tickets.new.title")}</SheetTitle>
        <SheetDescription>{t("support.tickets.create.hint")}</SheetDescription>
      </SheetHeader>
      <form onSubmit={handleSubmit} className={formDialogFormClass}>

          <ModalDialogBody variant="form" centered={false} inset="sheet" className="overflow-hidden">
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <MessageScroller className="min-h-0 flex-1 bg-muted/15 py-4">
              <Message align="end">
                <MessageContent>
                  <Bubble variant="default" align="end">
                    <BubbleContent className="whitespace-pre-wrap">{previewText}</BubbleContent>
                  </Bubble>
                </MessageContent>
              </Message>
            </MessageScroller>

            <div className="shrink-0 space-y-3 border-t border-[var(--shell-border-subtle)] bg-background py-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium" htmlFor="support-ticket-message">
                  {t("support.tickets.create.message_label")}
                </label>
                <Textarea
                  id="support-ticket-message"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={4}
                  placeholder={t("support.tickets.create.message_placeholder")}
                  disabled={pending}
                  autoFocus
                  className="min-h-24 resize-none"
                />
              </div>

              <SupportAttachmentPicker files={files} onChange={setFiles} disabled={pending} />

              {error ? (
                <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </div>
              ) : null}
            </div>
          </div>
          </ModalDialogBody>

          <SheetFooter className={formDialogFooterClass}>
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)} disabled={pending}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" size="sm" disabled={pending || !canSubmit}>
              <Send className="mr-1 size-4" />
              {t("support.tickets.submit")}
            </Button>
          </SheetFooter>
        </form>
    </CreateSideSheet>
  );
}
