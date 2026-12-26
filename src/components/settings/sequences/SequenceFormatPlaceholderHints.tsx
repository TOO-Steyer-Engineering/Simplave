"use client";

import { useState } from "react";
import { CircleHelp, Check, Copy, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useT } from "@/i18n/useT";
import { SEQUENCE_FORMAT_PLACEHOLDER_DOCS } from "@/lib/sequences/format-placeholders";
import { cn } from "@/lib/utils";

function PlaceholderCopyButton({ token }: { token: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const label = copied
    ? t("financeSequences.placeholders.copied")
    : t("financeSequences.placeholders.copyToken", { token });

  return (
    <button
      type="button"
      className={cn(
        "inline-flex size-5 shrink-0 items-center justify-center rounded-[5px] text-muted-foreground",
        "transition-colors hover:bg-muted hover:text-foreground",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      )}
      aria-label={label}
      title={label}
      onClick={async (e) => {
        e.preventDefault();
        e.stopPropagation();
        try {
          await navigator.clipboard.writeText(token);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        } catch {
          /* clipboard blocked */
        }
      }}
    >
      {copied ? (
        <Check className="size-3" aria-hidden />
      ) : (
        <Copy className="size-3" aria-hidden />
      )}
    </button>
  );
}

/** Popover-Hilfe für Trennung / format_infix — schließt nur per X (kein Klick außerhalb/Escape). */
export function SequenceFormatPlaceholderHints() {
  const t = useT();
  const [open, setOpen] = useState(false);

  function handleOpenChange(
    next: boolean,
    eventDetails: { reason: string },
  ) {
    if (!next) {
      const ignored = ["outside-press", "escape-key", "focus-out"];
      if (ignored.includes(eventDetails.reason)) return;
    }
    setOpen(next);
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        type="button"
        className="inline-flex size-8 shrink-0 items-center justify-center rounded-[5px] border border-input bg-transparent text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-popup-open:bg-muted data-popup-open:text-foreground"
        aria-label={t("financeSequences.placeholders.showAll")}
        aria-expanded={open}
      >
        <CircleHelp className="size-3.5" aria-hidden />
      </PopoverTrigger>
      <PopoverContent
        className="w-[min(28rem,92vw)] gap-0 p-0"
        align="end"
        side="top"
        sideOffset={8}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-3 py-2.5">
          <p className="text-sm font-medium leading-snug">{t("financeSequences.placeholders.showAll")}</p>
          <button
            type="button"
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-[5px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={t("common.close")}
            onClick={() => setOpen(false)}
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <div className="space-y-2 px-3 py-3">
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t("financeSequences.separatorHint")}
          </p>
          <div>
            <p className="mb-1.5 text-xs font-medium text-foreground">
              {t("financeSequences.separatorHintIntro")}
            </p>
            <ul
              className="space-y-1 rounded-[5px] border border-input bg-muted/20 px-2 py-1.5 text-xs text-muted-foreground"
            >
              {SEQUENCE_FORMAT_PLACEHOLDER_DOCS.map((doc) => (
                <li key={doc.token} className="flex min-w-0 items-center gap-1.5 leading-snug">
                  <PlaceholderCopyButton token={doc.token} />
                  <code className="shrink-0 font-mono text-[0.7rem] text-foreground">{doc.token}</code>
                  <span className="min-w-0 truncate">{t(doc.i18nKey)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
