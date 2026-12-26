"use client";

import { useEffect, useState, type ReactNode } from "react";

import { useI18n } from "@/i18n/I18nProvider";
import { useIsMobile } from "@/hooks/use-mobile";
import type {
  MailAttachment,
  MailEntityLink,
  MailMessageDetail,
  MailTag,
  MailTagColor,
} from "@/lib/mail/types";
import { startMailReply } from "@/lib/mail/start-reply";
import { shouldOpenFilePreview } from "@/lib/files/preview-kind";
import { rewriteMailCidReferences } from "@/lib/mail/rewrite-cid-references";
import { sanitizeMailHtml } from "@/lib/mail/sanitize-mail-html";
import { splitMailQuotedHtml } from "@/lib/mail/split-mail-quoted-html";
import { mailHtmlHasRemoteImages, stripRemoteMailImages } from "@/lib/mail/remote-images";
import type { MailFileSuggestProposal } from "@/lib/mail/ai/file-suggest";
import { mailAiUserErrorKey } from "@/lib/mail/ai/mail-ai-user-error";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DetailPaneSkeleton } from "@/components/ui/loading-skeletons";
import { cn } from "@/lib/utils";
import { MOBILE_TAP_SECONDARY_MIN_ROW_CLASS, MOBILE_TAP_SECONDARY_TARGET_CLASS } from "@/lib/ui/mobile-tap";
import { PinchZoomPane } from "@/components/ui/pinch-zoom-pane";

import { EntityNotesPanel } from "@/components/notes/EntityNotesPanel";
import { EntityLinkPanel } from "./EntityLinkPanel";
import { MailAttachmentPreviewDialog } from "./MailAttachmentPreviewDialog";
import { MailTagBadges } from "./MailTagBadges";
import { MailTagPicker } from "./MailTagPicker";
import type { MailTaskContext } from "./MailTaskDialog";
import type { ComposePrefill } from "./ComposeDialog";
import { AlignLeft01, CheckDone01, ChevronLeft, CornerUpLeft, Eye, EyeOff, Flag01, FolderClosed, Paperclip, ReverseLeft, ReverseRight, Translate01, Trash01 } from "@/components/icons/duotone";

/**
 * Lesebereich: eine Nachricht mit Aktionen, sanitisiertem HTML,
 * Anhaengen und Verknuepfungs-Panel. Remote-Bilder (https) werden geladen;
 * Scripts und javascript:-Links entfernt. Inline-Bilder (cid:) werden auf
 * lokale Anhang-URLs umgeschrieben.
 */

function renderPart(
  html: string,
  attachments: MailMessageDetail["attachments"],
  loadRemote: boolean,
): string {
  const rewritten = rewriteMailCidReferences(html, attachments);
  return sanitizeMailHtml(loadRemote ? rewritten : stripRemoteMailImages(rewritten));
}

function mailAiUserError(
  status: number,
  data: { error?: string },
  t: (key: string) => string,
): string {
  const key = mailAiUserErrorKey(status, data.error);
  if (key) return t(key);
  return data.error ?? t("mail.ai.unavailable");
}

function canPreviewAttachment(attachment: MailAttachment): boolean {
  return attachment.download_status === "stored" && shouldOpenFilePreview(attachment.filename);
}

function attachmentDownloadHref(attachment: MailAttachment): string | undefined {
  if (attachment.download_status !== "stored") return undefined;
  return `/api/mail/attachments/${attachment.id}`;
}

function MailIconToolbarButton({
  label,
  variant,
  size,
  className,
  disabled,
  onClick,
  children,
}: {
  label: string;
  variant: "ghost" | "outline";
  size: "icon" | "icon-sm";
  className?: string;
  disabled?: boolean;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant={variant}
            size={size}
            className={className}
            aria-label={label}
            disabled={disabled}
            onClick={onClick}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export function MessageView({
  messageId,
  tags,
  taskContext,
  onPatch,
  onDelete,
  onCompose,
  onCreateTag,
  onDeleteTag,
  onCreateTask,
  linksRefreshToken,
  listReturnTo,
  onBack,
}: {
  messageId: string | null;
  tags: MailTag[];
  taskContext: MailTaskContext | null;
  onPatch: (messageId: string, body: Record<string, unknown>) => Promise<void>;
  onDelete: (messageId: string) => Promise<void>;
  onCompose: (prefill: ComposePrefill) => void;
  onCreateTag: (name: string, color: MailTagColor) => Promise<void>;
  onDeleteTag: (tagId: string) => Promise<void>;
  /** Öffnet den (zentral in `MailClient` gehaltenen) Aufgabendialog. */
  onCreateTask: (messageId: string, defaultTitle: string, defaultDescription: string) => void;
  /** Erhöht sich in `MailClient`, sobald irgendwo eine Aufgabe angelegt wurde. */
  linksRefreshToken: number;
  /** Aktueller Mail-Listenstand (Filter/Ordner), damit Office-Schliessen denselben Blick zurückgibt. */
  listReturnTo?: string;
  /** Handy: zurück zur Liste (Master-Detail). */
  onBack?: () => void;
}) {
  const { t, locale } = useI18n();
  const isMobile = useIsMobile();
  const [message, setMessage] = useState<MailMessageDetail | null>(null);
  const [links, setLinks] = useState<MailEntityLink[]>([]);
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const [translatedHtml, setTranslatedHtml] = useState<string | null>(null);
  const [showTranslation, setShowTranslation] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [fileProposal, setFileProposal] = useState<MailFileSuggestProposal | null>(null);
  const [fileSuggesting, setFileSuggesting] = useState(false);
  const [fileApplying, setFileApplying] = useState(false);
  const [linksOpen, setLinksOpen] = useState(false);
  const [quotedOpen, setQuotedOpen] = useState(false);
  const [previewAttachment, setPreviewAttachment] = useState<MailAttachment | null>(null);
  const [loadRemoteImages, setLoadRemoteImages] = useState(false);

  const summarize = async () => {
    if (!messageId) return;
    setSummarizing(true);
    try {
      const res = await fetch("/api/ai/mail/summarize", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messageId }),
      });
      const data = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
      setSummary(res.ok ? (data.text ?? null) : mailAiUserError(res.status, data, t));
    } finally {
      setSummarizing(false);
    }
  };

  const translate = async () => {
    if (!messageId) return;
    setTranslating(true);
    try {
      const res = await fetch("/api/ai/mail/translate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messageId, targetLang: locale }),
      });
      const data = (await res.json().catch(() => ({}))) as { html?: string; error?: string };
      if (res.ok && data.html) {
        setTranslatedHtml(data.html);
        setShowTranslation(true);
      } else {
        setSummary(mailAiUserError(res.status, data, t));
      }
    } finally {
      setTranslating(false);
    }
  };

  const suggestFile = async () => {
    if (!messageId) return;
    setFileSuggesting(true);
    try {
      const res = await fetch("/api/ai/mail/file-suggest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messageId }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        proposal?: MailFileSuggestProposal;
        error?: string;
      };
      if (res.ok && data.proposal) {
        setFileProposal(data.proposal);
      } else {
        setSummary(mailAiUserError(res.status, data, t));
      }
    } finally {
      setFileSuggesting(false);
    }
  };

  const applyFileProposal = async () => {
    if (!message || !fileProposal) return;
    setFileApplying(true);
    try {
      const current = message.categories ?? [];
      const merged = [...current];
      for (const tag of fileProposal.tagNames) {
        if (!merged.includes(tag)) merged.push(tag);
      }
      const patch: Record<string, unknown> = { categories: merged };
      if (fileProposal.folderId) patch.targetFolderId = fileProposal.folderId;
      setMessage({ ...message, categories: merged });
      await onPatch(message.id, patch);

      const hasPrimaryStart = links.some((l) => l.link_role === "primary" && !l.is_suggestion);
      let primaryAssigned = hasPrimaryStart;
      for (const link of fileProposal.entityLinks) {
        await fetch("/api/mail/link", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            messageId: message.id,
            entityType: link.entityType,
            entityId: link.entityId,
            linkRole: primaryAssigned ? "secondary" : "primary",
          }),
        });
        primaryAssigned = true;
      }

      const res = await fetch(`/api/mail/messages/${message.id}`, { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { links: MailEntityLink[] };
        setLinks(data.links);
      }
      setFileProposal(null);
    } finally {
      setFileApplying(false);
    }
  };

  useEffect(() => {
    setSummary(null);
    setTranslatedHtml(null);
    setShowTranslation(false);
    setFileProposal(null);
    setLoadRemoteImages(false);
    setQuotedOpen(false);
    if (!messageId) {
      setMessage(null);
      setLinks([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    void fetch(`/api/mail/messages/${messageId}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as { message: MailMessageDetail; links: MailEntityLink[] };
      })
      .then((data) => {
        if (cancelled || !data) return;
        setMessage(data.message);
        setLinks(data.links);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [messageId]);

  const startReply = async (mode: "reply" | "reply_all" | "forward") => {
    if (!message) return;
    const prefill = await startMailReply(message.id, mode);
    if (prefill) onCompose(prefill);
  };

  const toggleTag = async (tagName: string) => {
    if (!message) return;
    const current = message.categories ?? [];
    const next = current.includes(tagName)
      ? current.filter((entry) => entry !== tagName)
      : [...current, tagName];
    setMessage({ ...message, categories: next });
    await onPatch(message.id, { categories: next });
  };

  /**
   * Nach dem Anlegen einer Aufgabe (Dialog liegt zentral in `MailClient`, da er
   * auch aus dem Listen-Kontextmenü heraus geöffnet wird): Verknuepfungen der
   * gerade offenen Nachricht neu laden.
   */
  useEffect(() => {
    if (!messageId || linksRefreshToken === 0) return;
    let cancelled = false;
    void fetch(`/api/mail/messages/${messageId}`, { cache: "no-store" })
      .then(async (res) => (res.ok ? ((await res.json()) as { links: MailEntityLink[] }) : null))
      .then((data) => {
        if (cancelled || !data) return;
        setLinks(data.links);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur bei Token-Wechsel neu laden, nicht bei jedem messageId-Wechsel (den deckt der Effekt oben bereits ab)
  }, [linksRefreshToken]);

  if (!messageId) {
    return (
      <div className="flex h-full min-h-0 items-center justify-center overflow-hidden text-sm text-muted-foreground">
        {t("mail.noMessageSelected")}
      </div>
    );
  }
  if (loading || !message) {
    return <DetailPaneSkeleton className="h-full" />;
  }

  const dateLabel = message.received_at ?? message.sent_at;
  const to = message.recipients.filter((r) => r.kind === "to");
  const cc = message.recipients.filter((r) => r.kind === "cc");
  const quotedSplit = splitMailQuotedHtml(message.body_html ?? "");
  const translatedSplit = translatedHtml ? splitMailQuotedHtml(translatedHtml) : null;
  const visibleCurrentHtml =
    showTranslation && translatedSplit ? translatedSplit.currentHtml : quotedSplit.currentHtml;
  const showHtmlBody = Boolean(message.body_html) || (showTranslation && translatedHtml);
  const visibleAttachments = message.attachments.filter((attachment) => !attachment.is_inline);

  const iconBtn = isMobile ? MOBILE_TAP_SECONDARY_TARGET_CLASS : undefined;
  const iconSize = isMobile ? ("icon" as const) : ("icon-sm" as const);

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
      <div
        data-mail-message-toolbar
        className={cn(
          "flex shrink-0 items-center gap-1 border-b px-1.5 pb-1.5 sm:gap-1.5 sm:p-2",
          "overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        )}
      >
        {onBack ? (
          <MailIconToolbarButton
            label={t("common.back")}
            variant="ghost"
            size={iconSize}
            className={iconBtn}
            onClick={onBack}
          >
            <ChevronLeft className="size-4" />
          </MailIconToolbarButton>
        ) : null}
        <MailIconToolbarButton
          label={t("mail.reply")}
          variant="outline"
          size={iconSize}
          className={iconBtn}
          onClick={() => void startReply("reply")}
        >
          <ReverseLeft className="size-4" />
        </MailIconToolbarButton>
        <MailIconToolbarButton
          label={t("mail.replyAll")}
          variant="outline"
          size={iconSize}
          className={iconBtn}
          onClick={() => void startReply("reply_all")}
        >
          <CornerUpLeft className="size-4" />
        </MailIconToolbarButton>
        <MailIconToolbarButton
          label={t("mail.forward")}
          variant="outline"
          size={iconSize}
          className={iconBtn}
          onClick={() => void startReply("forward")}
        >
          <ReverseRight className="size-4" />
        </MailIconToolbarButton>
        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
          <MailIconToolbarButton
            label={t("mail.ai.summarize")}
            variant="ghost"
            size={iconSize}
            className={iconBtn}
            disabled={summarizing}
            onClick={() => void summarize()}
          >
            <AlignLeft01 className="size-4" />
          </MailIconToolbarButton>
          <MailIconToolbarButton
            label={translating ? t("mail.ai.working") : t("mail.ai.translate")}
            variant="ghost"
            size={iconSize}
            className={iconBtn}
            disabled={translating}
            onClick={() => void translate()}
          >
            <Translate01 className="size-4" />
          </MailIconToolbarButton>
          <MailIconToolbarButton
            label={t("mail.ai.fileSuggest")}
            variant="ghost"
            size={iconSize}
            className={iconBtn}
            disabled={fileSuggesting}
            onClick={() => void suggestFile()}
          >
            <FolderClosed className="size-4" />
          </MailIconToolbarButton>
          {taskContext ? (
            <MailIconToolbarButton
              label={t("mail.task.create")}
              variant="ghost"
              size={iconSize}
              className={iconBtn}
              onClick={() =>
                onCreateTask(
                  message.id,
                  message.subject || t("mail.task.fallbackTitle"),
                  buildTaskDescription(message, t),
                )
              }
            >
              <CheckDone01 className="size-4" />
            </MailIconToolbarButton>
          ) : null}
          {!isMobile ? (
            <MailTagPicker
              tags={tags}
              selected={message.categories ?? []}
              onToggle={(name) => void toggleTag(name)}
              onCreate={onCreateTag}
              onDelete={onDeleteTag}
            />
          ) : null}
          <MailIconToolbarButton
            label={message.is_flagged ? t("mail.unflag") : t("mail.flag")}
            variant="ghost"
            size={iconSize}
            className={iconBtn}
            onClick={() => void onPatch(message.id, { isFlagged: !message.is_flagged })}
          >
            <Flag01 className={message.is_flagged ? "size-4 text-[var(--theme-link)]" : "size-4"} />
          </MailIconToolbarButton>
          <MailIconToolbarButton
            label={message.is_read ? t("mail.markUnread") : t("mail.markRead")}
            variant="ghost"
            size={iconSize}
            className={iconBtn}
            onClick={() => void onPatch(message.id, { isRead: !message.is_read })}
          >
            {message.is_read ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </MailIconToolbarButton>
          <MailIconToolbarButton
            label={t("mail.deleteAction")}
            variant="ghost"
            size={iconSize}
            className={iconBtn}
            onClick={() => {
              if (window.confirm(t("mail.deleteConfirm"))) void onDelete(message.id);
            }}
          >
            <Trash01 className="size-4" />
          </MailIconToolbarButton>
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-2 p-2 sm:space-y-3 sm:p-4">
          <div>
            <h2 className="text-base font-semibold leading-snug">{message.subject || "—"}</h2>
            <div className="mt-1 space-y-0.5 text-xs text-muted-foreground">
              <p>
                <span className="font-medium text-foreground">
                  {message.from_name ?? message.from_address}
                </span>{" "}
                {message.from_name ? `<${message.from_address}>` : ""}
              </p>
              {to.length > 0 ? (
                <p>
                  {t("mail.to")}: {to.map((r) => r.name ?? r.address).join(", ")}
                </p>
              ) : null}
              {cc.length > 0 ? (
                <p>
                  {t("mail.cc")}: {cc.map((r) => r.name ?? r.address).join(", ")}
                </p>
              ) : null}
              {dateLabel ? <p>{new Date(dateLabel).toLocaleString(locale)}</p> : null}
            </div>
            <MailTagBadges names={message.categories ?? []} tags={tags} className="mt-2" />
          </div>

          {isMobile ? null : (
            <div data-mail-link-actions="" className="flex flex-wrap items-center gap-1.5">
              <EntityLinkPanel className="contents" messageId={message.id} links={links} onChanged={setLinks} />
              <EntityNotesPanel
                entityType="mail_message"
                entityId={message.id}
                triggerSize="xs"
              />
            </div>
          )}

          {visibleAttachments.length > 0 ? (
            <div data-mail-attachments="" className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">{t("mail.attachments")}</p>
              <div className="flex flex-wrap gap-1.5">
                {visibleAttachments.map((attachment) => {
                  const previewable = canPreviewAttachment(attachment);
                  const href = previewable ? undefined : attachmentDownloadHref(attachment);
                  const isPending = attachment.download_status === "pending";
                  const chipClass =
                    "inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs hover:bg-accent aria-disabled:pointer-events-none aria-disabled:opacity-50";
                  const inner = (
                    <>
                      <Paperclip className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <span className="truncate">{attachment.filename}</span>
                      {isPending ? (
                        <Badge variant="outline" className="h-4 px-1 text-[10px]">
                          {t("mail.attachmentPending")}
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="h-4 px-1 text-[10px]">
                          {Math.max(1, Math.round(attachment.size_bytes / 1024))} KB
                        </Badge>
                      )}
                    </>
                  );
                  if (previewable) {
                    return (
                      <button
                        key={attachment.id}
                        type="button"
                        className={chipClass}
                        onClick={() => setPreviewAttachment(attachment)}
                      >
                        {inner}
                      </button>
                    );
                  }
                  return (
                    <a
                      key={attachment.id}
                      href={href}
                      className={chipClass}
                      aria-disabled={isPending || !href}
                    >
                      {inner}
                    </a>
                  );
                })}
              </div>
            </div>
          ) : null}

          {summary ? (
            <div className="rounded-lg border bg-muted/40 p-3">
              <p className="mb-1 text-xs font-medium text-muted-foreground">{t("mail.ai.summaryTitle")}</p>
              <p className="whitespace-pre-wrap text-sm">{summary}</p>
            </div>
          ) : null}

          {isMobile ? null : <Separator />}

          {!loadRemoteImages && mailHtmlHasRemoteImages(message.body_html ?? "") ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
              <span>{t("mail.remoteImagesBlocked")}</span>
              <Button type="button" size="sm" variant="outline" onClick={() => setLoadRemoteImages(true)}>
                {t("mail.remoteImagesLoad")}
              </Button>
            </div>
          ) : null}

          {translatedHtml ? (
            <div className="flex gap-2">
              {showTranslation ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowTranslation(false)}
                  aria-label={t("mail.ai.showOriginal")}
                >
                  {t("mail.ai.showOriginal")}
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowTranslation(true)}
                  aria-label={t("mail.ai.showTranslation")}
                >
                  {t("mail.ai.showTranslation")}
                </Button>
              )}
            </div>
          ) : null}

          <PinchZoomPane>
            {showHtmlBody ? (
              <>
                <div
                  data-mail-html-body=""
                  className="mail-html-canvas max-w-none overflow-x-auto break-words leading-snug [&_img]:h-auto [&_img]:max-w-full sm:[&_table]:max-w-full max-md:[&_table]:w-max max-md:[&_table]:max-w-none"
                  // eslint-disable-next-line react/no-danger -- sanitisiert via sanitizeMailHtml
                  dangerouslySetInnerHTML={{
                    __html: renderPart(visibleCurrentHtml, message.attachments, loadRemoteImages),
                  }}
                />
                {quotedSplit.quotedHtml ? (
                  <details
                    className="mt-2 rounded-lg border"
                    onToggle={(e) => setQuotedOpen((e.target as HTMLDetailsElement).open)}
                  >
                    <summary className="cursor-pointer px-3 py-2 text-sm text-muted-foreground">
                      {quotedSplit.quotedMeta.from
                        ? t("mail.quotedHistoryFrom", {
                            from: quotedSplit.quotedMeta.from,
                            date: quotedSplit.quotedMeta.dateLabel ?? "",
                          })
                        : t("mail.quotedHistory")}
                    </summary>
                    {quotedOpen ? (
                      <div
                        className="mail-html-canvas border-t px-3 py-2"
                        // eslint-disable-next-line react/no-danger -- sanitisiert via sanitizeMailHtml
                        dangerouslySetInnerHTML={{
                          __html: renderPart(quotedSplit.quotedHtml, message.attachments, loadRemoteImages),
                        }}
                      />
                    ) : null}
                  </details>
                ) : null}
              </>
            ) : (
              <pre className="whitespace-pre-wrap font-sans text-sm">{message.body_text ?? ""}</pre>
            )}
          </PinchZoomPane>

          {fileProposal ? (
            <div className="rounded-lg border bg-muted/40 p-3 space-y-2">
              <p className="text-xs font-medium text-muted-foreground">{t("mail.ai.fileSuggestTitle")}</p>
              {fileProposal.reason ? (
                <p className="text-sm">
                  <span className="font-medium text-muted-foreground">{t("mail.ai.fileReason")}: </span>
                  {fileProposal.reason}
                </p>
              ) : null}
              {fileProposal.folderId ? (
                <p className="text-sm">
                  <span className="font-medium text-muted-foreground">{t("mail.folders.custom")}: </span>
                  <span className="font-mono text-xs">{fileProposal.folderId}</span>
                </p>
              ) : null}
              {fileProposal.tagNames.length > 0 ? (
                <MailTagBadges names={fileProposal.tagNames} tags={tags} />
              ) : null}
              {fileProposal.entityLinks.length > 0 ? (
                <ul className="text-sm space-y-0.5">
                  {fileProposal.entityLinks.map((link) => (
                    <li key={`${link.entityType}:${link.entityId}`} className="font-mono text-xs">
                      {link.entityType} / {link.entityId}
                    </li>
                  ))}
                </ul>
              ) : null}
              <div className="flex gap-2 pt-1">
                <Button size="sm" disabled={fileApplying} onClick={() => void applyFileProposal()}>
                  {t("mail.ai.fileApply")}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={fileApplying}
                  onClick={() => setFileProposal(null)}
                >
                  {t("mail.ai.fileDismiss")}
                </Button>
              </div>
            </div>
          ) : null}

          {isMobile ? (
            <>
              <details
                className="rounded-lg border"
                open={linksOpen}
                onToggle={(e) => setLinksOpen((e.target as HTMLDetailsElement).open)}
              >
                <summary className={`${MOBILE_TAP_SECONDARY_MIN_ROW_CLASS} flex cursor-pointer items-center px-3 py-2 text-sm font-medium text-muted-foreground`}>
                  {t("mail.links.title")}
                  {links.length > 0 ? ` (${links.length})` : ""}
                </summary>
                <div className="border-t px-3 py-2">
                  <EntityLinkPanel messageId={message.id} links={links} onChanged={setLinks} />
                </div>
              </details>
              <details className="rounded-lg border">
                <summary className={`${MOBILE_TAP_SECONDARY_MIN_ROW_CLASS} flex cursor-pointer items-center px-3 py-2 text-sm font-medium text-muted-foreground`}>
                  {t("notes.links.panelTitle")}
                </summary>
                <div className="border-t px-3 py-2">
                  <EntityNotesPanel
                    entityType="mail_message"
                    entityId={message.id}
                    triggerSize="xs"
                  />
                </div>
              </details>
            </>
          ) : null}
        </div>
      </ScrollArea>
      <MailAttachmentPreviewDialog
        attachment={previewAttachment}
        returnTo={listReturnTo ?? `/dashboard/mail?message=${message.id}`}
        onClose={() => setPreviewAttachment(null)}
      />
    </div>
  );
}

/**
 * Vorbelegung der Beschreibung: Absender, Datum und Anriss der Nachricht.
 * Exportiert, weil `MessageList` dieselbe Vorbelegung fuer den Listen-
 * Kontextmenüpunkt "Aufgabe erstellen" braucht (Dialog liegt zentral in
 * `MailClient`).
 */
export function buildTaskDescription(
  message: Pick<MailMessageDetail, "from_name" | "from_address" | "snippet">,
  t: (key: string) => string,
): string {
  const sender = message.from_name
    ? `${message.from_name} <${message.from_address ?? ""}>`
    : (message.from_address ?? "");
  const lines = [`${t("mail.task.fromLine")}: ${sender}`.trim()];
  const snippet = message.snippet?.trim();
  if (snippet) lines.push("", snippet);
  return lines.join("\n");
}
