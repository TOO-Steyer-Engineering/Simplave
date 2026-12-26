"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Download, ExternalLink } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import { replaceLetterheadLogoPlaceholder } from "@/lib/company/branding-html-image";
import { fitPreviewScale } from "@/lib/finance/letterhead-preview-fit";
import {
  paginateLetterheadDocument,
  type LetterheadPreviewMetrics,
} from "@/lib/finance/letterhead-preview-pages";

type LetterheadHtmlPreviewDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  htmlTemplate: string;
  logoUrl?: string;
  title?: string;
  /** PDF desselben Belegs: zeigt „PDF öffnen“ und „Herunterladen“ im Kopf. */
  pdfHref?: string;
};

const EMPTY_METRICS: LetterheadPreviewMetrics & { scale: number } = {
  pages: 1,
  pageWidth: 794,
  pageHeight: 1123,
  totalHeight: 1123,
  scale: 1,
};

export function LetterheadHtmlPreviewDialog({
  open,
  onOpenChange,
  htmlTemplate,
  logoUrl = "",
  title,
  pdfHref,
}: LetterheadHtmlPreviewDialogProps) {
  const t = useT();
  const previewTitle = title ?? t("company.branding.letterhead.htmlPreviewLabel");
  const previewSrcDoc = replaceLetterheadLogoPlaceholder(htmlTemplate, logoUrl);
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const frameMetrics = useRef<LetterheadPreviewMetrics | null>(null);
  const [metrics, setMetrics] = useState(EMPTY_METRICS);

  const fit = useCallback((frame: LetterheadPreviewMetrics) => {
    frameMetrics.current = frame;
    const stage = stageRef.current;
    if (!stage) return;
    const style = getComputedStyle(stage);
    const availableWidth = stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    setMetrics({
      ...frame,
      // Auf die Breite einpassen; längere Belege scrollen.
      scale: fitPreviewScale(availableWidth, Number.POSITIVE_INFINITY, frame.pageWidth, frame.pageHeight),
    });
  }, []);

  const measure = useCallback(() => {
    const doc = frameRef.current?.contentDocument;
    if (!doc) return;
    const frame = paginateLetterheadDocument(doc);
    if (frame.pageHeight < 8) {
      requestAnimationFrame(() => {
        const retry = frameRef.current?.contentDocument;
        if (!retry) return;
        const again = paginateLetterheadDocument(retry);
        fit(
          again.pageHeight < 8
            ? { pages: 1, pageWidth: EMPTY_METRICS.pageWidth, pageHeight: EMPTY_METRICS.pageHeight, totalHeight: EMPTY_METRICS.pageHeight }
            : again,
        );
      });
      return;
    }
    fit(frame);
  }, [fit]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!open || !stage) return;
    const observer = new ResizeObserver(() => {
      if (frameMetrics.current) fit(frameMetrics.current);
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, [fit, open, previewSrcDoc]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showFullscreenButton={false}
        actionsClassName="top-3 right-3"
        className="flex !h-[calc(100svh-2rem)] !max-h-none w-[min(calc(100vw-2rem),calc(210mm+2.5rem))] !max-w-[calc(100vw-2rem)] !gap-0 !overflow-hidden !p-0 sm:!max-w-[min(calc(100vw-2rem),calc(210mm+2.5rem))]"
      >
        <DialogHeader className="h-14 shrink-0 flex-row items-center justify-between gap-2 border-b pr-14 pl-4">
          <DialogTitle className="truncate">{previewTitle}</DialogTitle>
          {pdfHref ? (
            <div className="flex shrink-0 items-center gap-2">
              <ButtonLink variant="outline" size="sm" href={pdfHref} target="_blank" rel="noopener" data-preview-pdf-open>
                <ExternalLink className="size-3.5" aria-hidden />
                {t("financeDocumentWorkbench.openPdf")}
              </ButtonLink>
              <ButtonLink variant="outline" size="sm" href={`${pdfHref}&download=1`} data-preview-pdf-download>
                <Download className="size-3.5" aria-hidden />
                <span className="max-sm:sr-only">{t("financeDocumentWorkbench.downloadPdf")}</span>
              </ButtonLink>
            </div>
          ) : null}
        </DialogHeader>
        <div
          ref={stageRef}
          className="flex min-h-0 flex-1 justify-center overflow-auto overscroll-contain bg-[var(--shell-border-subtle)]/30 p-4"
        >
          <div
            className="relative shrink-0"
            style={{
              width: metrics.pageWidth * metrics.scale,
              height: metrics.totalHeight * metrics.scale,
            }}
          >
            <iframe
              ref={frameRef}
              title={previewTitle}
              sandbox="allow-same-origin"
              scrolling="no"
              srcDoc={previewSrcDoc}
              onLoad={measure}
              className="pointer-events-none absolute top-0 left-0 block border-0 bg-transparent"
              style={{
                width: metrics.pageWidth,
                height: metrics.totalHeight,
                transform: `scale(${metrics.scale})`,
                transformOrigin: "top left",
              }}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
