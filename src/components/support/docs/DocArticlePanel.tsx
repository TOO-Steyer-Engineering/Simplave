"use client";

import { useCallback } from "react";
import { ArrowLeft, Copy, Check, X, Loader2 } from "lucide-react";
import { SupportDocsMarkdown } from "@/components/support/docs/SupportDocsMarkdown";
import {
  labelFromDocPath,
  useSupportDocContent,
} from "@/hooks/use-support-doc-content";
import { slugFromDocPath } from "@/lib/docs/support-docs-paths";
import { Routes } from "@/lib/routes";
import { useState } from "react";

type DocArticlePanelProps = {
  docPath: string;
  locale: string;
  onClose: () => void;
  onBack: () => void;
  backLabel: string;
  closeLabel: string;
  copyLinkLabel: string;
  copiedLabel: string;
  loadingLabel: string;
  errorLabel: string;
  onOpenDoc: (docPath: string) => void;
  availablePaths?: ReadonlySet<string>;
  articleTitle?: (slug: string) => string;
  className?: string;
};

export function DocArticlePanel({
  docPath,
  locale,
  onClose,
  onBack,
  backLabel,
  closeLabel,
  copyLinkLabel,
  copiedLabel,
  loadingLabel,
  errorLabel,
  onOpenDoc,
  availablePaths,
  articleTitle,
  className = "",
}: DocArticlePanelProps) {
  const { bodyRef, content, loading, error, currentDoc, scrollToAnchor } =
    useSupportDocContent(docPath, locale);
  const [copied, setCopied] = useState(false);

  const slug = slugFromDocPath(docPath.split("#")[0]);
  const title =
    (slug && articleTitle?.(slug)) ||
    labelFromDocPath(docPath.split("#")[0]);

  const handleNavigate = useCallback(
    (target: string) => {
      const pathOnly = target.split("#")[0];
      if (pathOnly === currentDoc) {
        scrollToAnchor(target.includes("#") ? target.slice(target.indexOf("#")) : "");
        return;
      }
      onOpenDoc(target);
    },
    [currentDoc, onOpenDoc, scrollToAnchor],
  );

  const copyLink = async () => {
    if (!slug) return;
    const url = `${window.location.origin}${Routes.support.doc(slug)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  return (
    <aside
      className={`flex min-h-0 min-w-0 flex-col overflow-hidden bg-[var(--shell-card-bg)] ${className}`}
    >
      <div className="ui-panel-header flex shrink-0 items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <button
            type="button"
            onClick={onBack}
            className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-[var(--shell-muted-bg)] hover:text-[var(--shell-text-primary)]"
            aria-label={backLabel}
            title={backLabel}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          {slug && (
            <button
              type="button"
              onClick={() => void copyLink()}
              className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-[var(--shell-muted-bg)] hover:text-[var(--shell-text-primary)]"
              aria-label={copyLinkLabel}
              title={copyLinkLabel}
            >
              {copied ? <Check className="h-4 w-4 text-[var(--status-ok-fg)]" /> : <Copy className="h-4 w-4" />}
            </button>
          )}
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-[var(--shell-text-primary)]">
              {title}
            </h2>
            {copied && (
              <p className="text-xs text-[var(--status-ok-fg)]">{copiedLabel}</p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-[var(--shell-muted-bg)] hover:text-[var(--shell-text-primary)]"
          aria-label={closeLabel}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div
        ref={bodyRef}
        className="support-docs-article-panel min-h-0 flex-1 overflow-y-auto px-5 py-5 md:px-6"
      >
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            {loadingLabel}
          </div>
        ) : error ? (
          <div className="rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-4 py-3 text-sm text-[var(--status-warn-fg)]">
            {errorLabel}
          </div>
        ) : (
          <SupportDocsMarkdown
            content={content}
            currentDoc={currentDoc}
            onOpenDoc={handleNavigate}
            onAnchor={scrollToAnchor}
            activeDocLink={docPath}
            availablePaths={availablePaths}
            articleTitle={articleTitle}
          />
        )}
      </div>
    </aside>
  );
}
