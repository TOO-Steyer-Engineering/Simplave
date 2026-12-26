"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { Send } from "lucide-react";

import { SupportAttachmentPicker } from "@/components/support/SupportAttachmentPicker";
import { SupportAttachmentPreviewDialog } from "@/components/support/SupportAttachmentPreviewDialog";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import { Message, MessageContent, MessageFooter, MessageHeader } from "@/components/ui/message";
import { MessageScroller } from "@/components/ui/message-scroller";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/i18n/I18nProvider";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type {
  SupportAttachmentRow,
  SupportMessageRow,
  SupportTicketRow,
} from "@/lib/support/support-ticket-types";
import {
  fetchTicketDetailAction,
  postTicketMessageAction,
  syncTicketAction,
} from "@/app/(main)/support/tickets/actions";
import {
  supportAttachmentDownloadHref,
  supportAttachmentIsImage,
  supportAttachmentOpenMode,
} from "@/lib/support/support-attachment-open";

type MessageWithAttachments = SupportMessageRow & { attachments: SupportAttachmentRow[] };

type Props = {
  ticket: SupportTicketRow;
  initialMessages: MessageWithAttachments[];
};

export function SupportTicketThread({ ticket, initialMessages }: Props) {
  const { t } = useI18n();
  const { dateTime } = useRegionalFormatters();
  const [ticketState, setTicketState] = useState(ticket);
  const [messages, setMessages] = useState(initialMessages);
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [previewAttachment, setPreviewAttachment] = useState<SupportAttachmentRow | null>(null);
  const [pending, startTransition] = useTransition();

  const reloadDetail = useCallback(async () => {
    const detail = await fetchTicketDetailAction(ticket.id);
    if (!detail) return;
    setTicketState(detail.ticket);
    setMessages(detail.messages);
  }, [ticket.id]);

  const runSync = useCallback(() => {
    startTransition(async () => {
      await syncTicketAction(ticket.id);
      await reloadDetail();
    });
  }, [reloadDetail, ticket.id]);

  useEffect(() => {
    setTicketState(ticket);
  }, [ticket]);

  useEffect(() => {
    setMessages(initialMessages);
  }, [initialMessages]);

  useEffect(() => {
    if (!ticketState.hub_ticket_id) return undefined;
    const interval = setInterval(runSync, 20_000);
    return () => clearInterval(interval);
  }, [runSync, ticketState.hub_ticket_id]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim() && files.length === 0) return;

    startTransition(async () => {
      if (files.length > 0) {
        const formData = new FormData();
        formData.set("body", body.trim() || t("support.tickets.attachment_only"));
        for (const file of files) formData.append("files", file);
        const res = await fetch(`/api/support/tickets/${ticket.id}/messages`, {
          method: "POST",
          body: formData,
        });
        if (!res.ok) return;
        await reloadDetail();
        setBody("");
        setFiles([]);
        return;
      }

      const result = await postTicketMessageAction(ticket.id, body.trim());
      if (result.status === "ok") {
        setBody("");
        runSync();
      }
    });
  };

  return (
    <div className="ui-section flex min-h-0 flex-1 flex-col gap-0 overflow-hidden !border-0 p-0 !shadow-none">
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 text-sm text-muted-foreground">
        <span>{t(`support.ticket.type.${ticketState.type}`)}</span>
        <span>·</span>
        <span>{t(`support.tickets_module.${ticketState.module}`)}</span>
        <span>·</span>
        <span className="rounded-md bg-muted px-2 py-0.5 text-xs">{ticketState.status}</span>
        {ticketState.sync_status !== "synced" && (
          <span className="text-[var(--status-warn-fg)]">{t("support.tickets.sync_pending")}</span>
        )}
      </div>

      <MessageScroller className="min-h-[360px] flex-1 bg-muted/15 px-4 py-4">
        {messages.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground">{t("support.tickets.thread_empty")}</p>
        ) : (
          messages.map((msg) => {
            const isCustomer = msg.author_type === "customer";
            const align = isCustomer ? "end" : "start";
            const variant = isCustomer
              ? "default"
              : msg.author_type === "support"
                ? "secondary"
                : "muted";

            return (
              <Message key={msg.id} align={align}>
                <MessageContent>
                  <MessageHeader>
                    {isCustomer
                      ? t("support.tickets.author.you")
                      : t("support.tickets.author.support")}
                  </MessageHeader>
                  <Bubble variant={variant} align={align}>
                    <BubbleContent className="whitespace-pre-wrap">{msg.body}</BubbleContent>
                  </Bubble>
                  {msg.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2 px-1">
                      {msg.attachments.map((att) => {
                        const openMode = supportAttachmentOpenMode({
                          mimeType: att.mime_type,
                          fileName: att.filename,
                        });
                        const chipClass =
                          "inline-flex max-w-full flex-col items-start gap-1 rounded-lg bg-background px-2 py-1 text-xs hover:bg-muted";
                        if (openMode === "preview") {
                          const isImage = supportAttachmentIsImage({
                            mimeType: att.mime_type,
                            fileName: att.filename,
                          });
                          return (
                            <button
                              key={att.id}
                              type="button"
                              className={chipClass}
                              onClick={() => setPreviewAttachment(att)}
                            >
                              {isImage ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={supportAttachmentDownloadHref(att.id)}
                                  alt=""
                                  className="max-h-40 max-w-[220px] rounded-md object-contain"
                                />
                              ) : null}
                              <span className="truncate">{att.filename}</span>
                            </button>
                          );
                        }
                        return (
                          <a
                            key={att.id}
                            href={supportAttachmentDownloadHref(att.id)}
                            className={chipClass}
                            download
                          >
                            {att.filename}
                          </a>
                        );
                      })}
                    </div>
                  )}
                  <MessageFooter>{dateTime(msg.created_at)}</MessageFooter>
                </MessageContent>
              </Message>
            );
          })
        )}
      </MessageScroller>

      {ticketState.status !== "closed" && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 bg-background p-4"
        >
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={3}
            placeholder={t("support.tickets.reply_placeholder")}
            disabled={pending}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SupportAttachmentPicker files={files} onChange={setFiles} disabled={pending} />
            <Button type="submit" size="sm" disabled={pending || (!body.trim() && files.length === 0)}>
              <Send className="mr-1 size-4" />
              {t("support.tickets.send_reply")}
            </Button>
          </div>
        </form>
      )}
      <SupportAttachmentPreviewDialog
        attachment={previewAttachment}
        returnTo={`/support/tickets/${ticket.id}`}
        onClose={() => setPreviewAttachment(null)}
      />
    </div>
  );
}
