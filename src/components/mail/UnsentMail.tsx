"use client";

import { AlertCircle, Paperclip } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useI18n } from "@/i18n/I18nProvider";
import { shortSendError, type UnsentMessageItem } from "@/lib/mail/unsent-folder";
import { cn } from "@/lib/utils";

function formatWhen(value: string, locale: string): string {
  const date = new Date(value);
  const sameDay = date.toDateString() === new Date().toDateString();
  return sameDay
    ? date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })
    : date.toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "2-digit" });
}

/** Mittlere Spalte im Ordner „Nicht gesendet“. */
export function UnsentMessageList({
  messages,
  loading,
  selectedMessageId,
  onSelect,
}: {
  messages: UnsentMessageItem[];
  loading: boolean;
  selectedMessageId: string | null;
  onSelect: (messageId: string) => void;
}) {
  const { t, locale } = useI18n();
  return (
    <div className="flex h-full min-h-0 flex-col" data-unsent-list>
      <p className="m-0 shrink-0 px-3 pb-2 pt-3 text-xs leading-snug text-muted-foreground">{t("mail.unsent.hint")}</p>
      <ScrollArea className="min-h-0 flex-1">
        {loading ? null : messages.length === 0 ? (
          <p className="px-3 py-6 text-sm text-muted-foreground">{t("mail.unsent.empty")}</p>
        ) : (
          <ul>
            {messages.map((message) => (
              <li key={message.id}>
                <button
                  type="button"
                  onClick={() => onSelect(message.id)}
                  data-unsent-row={message.id}
                  className={cn(
                    "block w-full px-3 py-2 text-left hover:bg-accent/60",
                    selectedMessageId === message.id && "bg-accent",
                  )}
                >
                  <div className="flex items-baseline justify-between gap-2 text-xs text-muted-foreground">
                    <span className="truncate">{t("mail.unsent.to", { to: message.to.join(", ") || "–" })}</span>
                    <span className="shrink-0">{formatWhen(message.created_at, locale)}</span>
                  </div>
                  <div className="mt-0.5 flex min-w-0 items-center gap-1.5">
                    <Badge variant="destructive" className="h-4 shrink-0 px-1 text-[10px]">
                      {message.send_status === "failed" ? t("mail.unsent.badge") : t("mail.unsent.badgeStuck")}
                    </Badge>
                    <span className="truncate text-sm">{message.subject || "—"}</span>
                    {message.has_attachments ? (
                      <Paperclip className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={1.5} aria-hidden="true" />
                    ) : null}
                  </div>
                  <p className="m-0 mt-0.5 truncate text-xs text-[var(--status-bad-fg,#b42318)]">
                    {message.send_error ? shortSendError(message.send_error) : t("mail.unsent.stuck")}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </ScrollArea>
    </div>
  );
}

/** Hinweis oben in der Mail: warum nicht gesendet, und was jetzt. */
export function UnsentBanner({
  message,
  onResend,
  onEdit,
  onDiscard,
}: {
  message: UnsentMessageItem;
  onResend: () => Promise<void>;
  onEdit: () => Promise<void>;
  onDiscard: () => Promise<void>;
}) {
  const { t, locale } = useI18n();
  const [busy, setBusy] = useState<null | "resend" | "edit" | "discard">(null);
  const run = (kind: "resend" | "edit" | "discard", fn: () => Promise<void>) => async () => {
    setBusy(kind);
    try {
      await fn();
    } finally {
      setBusy(null);
    }
  };
  const when = new Date(message.created_at).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
  return (
    <div
      className="mx-4 mt-4 shrink-0 rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3"
      role="alert"
      data-unsent-banner
    >
      <h3 className="m-0 flex items-center gap-2 text-[15px] font-semibold text-[var(--status-bad-fg)]">
        <AlertCircle className="size-4" aria-hidden="true" />
        {t("mail.unsent.bannerTitle")}
      </h3>
      <p className="m-0 mt-1 text-sm">
        {message.send_status === "failed" ? t("mail.unsent.bannerFailed", { when }) : t("mail.unsent.bannerStuck", { when })}
      </p>
      {message.send_error ? (
        <pre className="my-2 max-h-32 overflow-auto whitespace-pre-wrap rounded-[4px] border border-[var(--status-bad-border)] bg-[var(--shell-card-bg,#fff)] px-2 py-1.5 text-xs">
          {message.send_error}
        </pre>
      ) : null}
      <div className="mt-2 flex flex-wrap gap-2">
        <Button type="button" variant="default" size="sm" disabled={busy !== null} onClick={run("resend", onResend)} data-unsent-resend>
          {busy === "resend" ? t("mail.unsent.resending") : t("mail.unsent.resend")}
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={busy !== null} onClick={run("edit", onEdit)} data-unsent-edit>
          {t("mail.unsent.edit")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-[var(--status-bad-fg)]"
          disabled={busy !== null}
          onClick={run("discard", onDiscard)}
          data-unsent-discard
        >
          {t("mail.unsent.discard")}
        </Button>
      </div>
    </div>
  );
}
