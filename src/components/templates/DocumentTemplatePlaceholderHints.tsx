"use client";

import { useState } from "react";
import { CircleHelp, Check, Copy, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useT } from "@/i18n/useT";
import {
  DOCUMENT_TEMPLATE_PLACEHOLDER_GROUPS,
  documentTemplatePlaceholderToken,
  type DocumentTemplatePlaceholderGroup,
} from "@/lib/templates/document-template-placeholders";
import { cn } from "@/lib/utils";

function PlaceholderCopyButton({ token }: { token: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const label = copied
    ? t("templates.variables.placeholderHints.copied")
    : t("templates.variables.placeholderHints.copyToken", { token });

  return (
    <button
      type="button"
      className={cn(
        "inline-flex size-5 shrink-0 items-center justify-center rounded-md text-muted-foreground",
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

export function DocumentTemplatePlaceholderList({
  groups,
}: {
  groups: DocumentTemplatePlaceholderGroup[];
}) {
  const t = useT();

  return (
    <div className="space-y-3 rounded-lg border border-input bg-muted/15 p-3">
      <div>
        <p className="text-sm font-medium text-foreground">
          {t("templates.variables.placeholderHints.intro")}
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {t("templates.variables.placeholderHints.bodyPreview")}
        </p>
      </div>
      <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
        {groups.map((group) => (
          <div key={group.groupI18nKey}>
            <p className="mb-1 text-[0.65rem] font-semibold uppercase tracking-wide text-muted-foreground">
              {t(group.groupI18nKey)}
            </p>
            <ul className="space-y-1 text-xs text-muted-foreground">
              {group.docs.map((entry) => {
                const token = documentTemplatePlaceholderToken(entry.key);
                return (
                  <li key={entry.key} className="flex min-w-0 items-center gap-1.5 leading-snug">
                    <PlaceholderCopyButton token={token} />
                    <code className="shrink-0 font-mono text-[0.7rem] text-foreground">{token}</code>
                    <span className="min-w-0 truncate">{t(entry.i18nKey)}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Popover-Hilfe für {{variable}}-Platzhalter in Briefpapier- und Dokumentvorlagen. */
export function DocumentTemplatePlaceholderHints() {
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
        className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-input bg-transparent text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-popup-open:bg-muted data-popup-open:text-foreground"
        aria-label={t("templates.variables.placeholderHints.showAll")}
        aria-expanded={open}
      >
        <CircleHelp className="size-3.5" aria-hidden />
      </PopoverTrigger>
      <PopoverContent
        className="max-h-[min(32rem,70vh)] w-[min(28rem,92vw)] gap-0 overflow-y-auto p-0"
        align="end"
        side="top"
        sideOffset={8}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-border bg-popover px-3 py-2.5">
          <p className="text-sm font-medium leading-snug">
            {t("templates.variables.placeholderHints.showAll")}
          </p>
          <button
            type="button"
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={t("common.close")}
            onClick={() => setOpen(false)}
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <div className="space-y-3 px-3 py-3">
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t("templates.variables.placeholderHints.hint")}
          </p>
          <div>
            <p className="mb-1.5 text-xs font-medium text-foreground">
              {t("templates.variables.placeholderHints.intro")}
            </p>
            <div className="space-y-3">
              {DOCUMENT_TEMPLATE_PLACEHOLDER_GROUPS.map((group) => (
                <div key={group.groupI18nKey}>
                  <p className="mb-1 text-[0.65rem] font-semibold uppercase tracking-wide text-muted-foreground">
                    {t(group.groupI18nKey)}
                  </p>
                  <ul className="space-y-1 rounded-lg border border-input bg-muted/20 px-2 py-1.5 text-xs text-muted-foreground">
                    {group.docs.map((doc) => {
                      const token = documentTemplatePlaceholderToken(doc.key);
                      return (
                        <li key={doc.key} className="flex min-w-0 items-center gap-1.5 leading-snug">
                          <PlaceholderCopyButton token={token} />
                          <code className="shrink-0 font-mono text-[0.7rem] text-foreground">
                            {token}
                          </code>
                          <span className="min-w-0 truncate">{t(doc.i18nKey)}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
