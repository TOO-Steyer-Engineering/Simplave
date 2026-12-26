"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import { nextOfficeZoom } from "@/lib/office/zoom";
import { OfficeZoomToolbar } from "@/components/office/OfficeZoomToolbar";
import { OfficeZoomGestureLayer } from "@/components/office/office-zoom-gestures";

type Props = {
  bytes: ArrayBuffer;
  compact?: boolean;
  zoomScale?: number;
};

export function OfficePdfViewer({ bytes, compact = false, zoomScale }: Props) {
  const t = useT();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [internalScale, setInternalScale] = useState(compact ? 0.9 : 1.15);
  const [error, setError] = useState<string | null>(null);
  const scale = zoomScale ?? internalScale;
  const externalZoom = zoomScale != null;

  useEffect(() => {
    let cancelled = false;
    const data = bytes.slice(0);
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url,
        ).toString();
        const doc = await pdfjs.getDocument({ data }).promise;
        if (cancelled) return;
        setPageCount(doc.numPages);
        const target = Math.min(page, doc.numPages);
        const pdfPage = await doc.getPage(target);
        if (cancelled) return;
        const viewport = pdfPage.getViewport({ scale });
        const canvas = canvasRef.current;
        if (!canvas) return;
        const context = canvas.getContext("2d");
        if (!context) return;
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await pdfPage.render({ canvasContext: context, viewport }).promise;
      } catch {
        if (!cancelled) setError(t("office.loadError"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [bytes, page, scale, t]);

  if (error) {
    return <p className="p-6 text-sm text-[var(--shell-text-secondary)]">{error}</p>;
  }

  const showPageNav = pageCount > 1;
  const showToolbar = showPageNav || !externalZoom;

  const paper = (
    <div className="mx-auto w-fit bg-white shadow-sm ring-1 ring-black/5">
      <canvas ref={canvasRef} className="block max-w-full" />
    </div>
  );

  return (
    <div className="flex h-full flex-col">
      {showToolbar ? (
        <OfficeZoomToolbar
          scale={scale}
          showZoom={!externalZoom}
          onZoomIn={() => setInternalScale((s) => nextOfficeZoom(s, 1))}
          onZoomOut={() => setInternalScale((s) => nextOfficeZoom(s, -1))}
        >
          {showPageNav ? (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                ‹
              </Button>
              <span className="px-1 text-xs text-[var(--shell-text-secondary)]">
                {t("office.pageLabel", { n: page, total: pageCount })}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={page >= pageCount}
                onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
              >
                ›
              </Button>
            </>
          ) : null}
        </OfficeZoomToolbar>
      ) : null}
      {externalZoom ? (
        <div className="flex-1 overflow-auto bg-[var(--shell-muted-bg)] p-4">{paper}</div>
      ) : (
        <OfficeZoomGestureLayer
          scale={scale}
          onScale={setInternalScale}
          className="flex-1 overflow-auto bg-[var(--shell-muted-bg)] p-4"
        >
          {paper}
        </OfficeZoomGestureLayer>
      )}
    </div>
  );
}
