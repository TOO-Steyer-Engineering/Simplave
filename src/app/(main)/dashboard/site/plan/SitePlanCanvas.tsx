"use client";

import * as React from "react";
import { Minus, Plus, Scan } from "lucide-react";

import { useT } from "@/i18n/useT";
import type { PlanFileKind } from "@/lib/projects/site-log-types";
import { cn } from "@/lib/utils";

const MIN_ZOOM = 1;
const MAX_ZOOM = 5;
/** Größte Kantenlänge des PDF-Canvas in Pixeln (Speicher am Tablet). */
const MAX_CANVAS_EDGE = 4096;
/** Rand um den Plan im Ausschnitt (entspricht p-3). */
const SURFACE_GAP = 12;

type PdfDoc = {
  numPages: number;
  getPage: (n: number) => Promise<{
    getViewport: (o: { scale: number }) => { width: number; height: number };
    render: (o: {
      canvasContext: CanvasRenderingContext2D;
      viewport: { width: number; height: number };
    }) => { promise: Promise<void>; cancel: () => void };
  }>;
};

function clampZoom(z: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(z * 100) / 100));
}

/**
 * Planfläche mit Zoom (Knöpfe, zwei Finger, Strg+Mausrad) und Verschieben per Scrollen.
 * Alles, was auf dem Plan liegt, kommt als children in Prozent-Koordinaten.
 */
export function SitePlanCanvas({
  url,
  kind,
  page,
  onPageCount,
  interactive = true,
  touchLocked = false,
  surfaceRef,
  onSurfacePointerDown,
  onSurfaceClick,
  children,
}: {
  url: string | null;
  kind: PlanFileKind;
  page: number;
  onPageCount?: (count: number) => void;
  interactive?: boolean;
  /** Beim Zeichnen: kein Scrollen und kein Zoom mit dem Finger. */
  touchLocked?: boolean;
  surfaceRef: React.RefObject<HTMLDivElement | null>;
  onSurfacePointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onSurfaceClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  children?: React.ReactNode;
}) {
  const t = useT();
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const pdfRef = React.useRef<{ url: string; doc: PdfDoc } | null>(null);
  const [aspect, setAspect] = React.useState<number | null>(null);
  const [box, setBox] = React.useState({ width: 0, height: 0 });
  const [zoom, setZoom] = React.useState(1);
  const [failed, setFailed] = React.useState(false);
  const pointers = React.useRef(new Map<number, { x: number; y: number }>());
  const pinch = React.useRef<{ dist: number; zoom: number } | null>(null);
  const suppressClick = React.useRef(false);

  React.useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => setBox({ width: el.clientWidth, height: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Neuer Plan oder neue Seite: wieder ganz zeigen.
  React.useEffect(() => {
    setZoom(1);
    setFailed(false);
    if (kind !== "pdf") setAspect(null);
  }, [url, page, kind]);

  // Ganzer Plan im Ausschnitt, abzüglich des Rands (p-3 rundum).
  const baseWidth = React.useMemo(() => {
    const width = Math.max(0, box.width - 2 * SURFACE_GAP);
    const height = Math.max(0, box.height - 2 * SURFACE_GAP);
    if (!aspect || width <= 0) return width;
    const byHeight = height > 0 ? height * aspect : width;
    return Math.max(120, Math.min(width, byHeight));
  }, [aspect, box]);
  const surfaceWidth = Math.round(baseWidth * zoom);

  // PDF: Dokument einmal laden, die gewählte Seite passend zur Zoomstufe zeichnen.
  React.useEffect(() => {
    if (kind !== "pdf" || !url || surfaceWidth <= 0) return;
    let cancelled = false;
    let renderTask: { cancel: () => void } | null = null;
    const timer = window.setTimeout(async () => {
      try {
        let doc = pdfRef.current?.url === url ? pdfRef.current.doc : null;
        if (!doc) {
          const pdfjs = await import("pdfjs-dist");
          pdfjs.GlobalWorkerOptions.workerSrc = new URL(
            "pdfjs-dist/build/pdf.worker.min.mjs",
            import.meta.url,
          ).toString();
          doc = (await pdfjs.getDocument(url).promise) as unknown as PdfDoc;
          pdfRef.current = { url, doc };
          onPageCount?.(doc.numPages);
        }
        const pdfPage = await doc.getPage(Math.min(Math.max(1, page), doc.numPages));
        const unit = pdfPage.getViewport({ scale: 1 });
        if (cancelled) return;
        setAspect(unit.width / unit.height);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const scale = Math.min(
          (surfaceWidth * dpr) / unit.width,
          MAX_CANVAS_EDGE / Math.max(unit.width, unit.height),
        );
        const viewport = pdfPage.getViewport({ scale });
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");
        if (!canvas || !ctx || cancelled) return;
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const task = pdfPage.render({ canvasContext: ctx, viewport });
        renderTask = task;
        await task.promise;
      } catch (error) {
        if (!cancelled && !(error instanceof Error && error.name === "RenderingCancelledException")) {
          console.error("Plan-PDF konnte nicht gezeichnet werden", error);
          setFailed(true);
        }
      }
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      renderTask?.cancel();
    };
  }, [kind, url, page, surfaceWidth, onPageCount]);

  // Beim Zoomen die Mitte des sichtbaren Ausschnitts halten.
  const zoomTo = React.useCallback((next: number) => {
    const el = scrollRef.current;
    setZoom((prev) => {
      const z = clampZoom(next);
      if (el && z !== prev) {
        const cx = (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth;
        const cy = (el.scrollTop + el.clientHeight / 2) / el.scrollHeight;
        requestAnimationFrame(() => {
          el.scrollLeft = cx * el.scrollWidth - el.clientWidth / 2;
          el.scrollTop = cy * el.scrollHeight - el.clientHeight / 2;
        });
      }
      return z;
    });
  }, []);

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "touch") return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom };
      suppressClick.current = true;
    }
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.current.dist > 0) zoomTo((pinch.current.zoom * dist) / pinch.current.dist);
    }
  }

  function onPointerEnd(e: React.PointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (pointers.current.size === 0) window.setTimeout(() => (suppressClick.current = false), 250);
  }

  if (!url) {
    return <p className="p-4 text-sm text-[var(--shell-text-secondary)]">{t("sitePlan.noPlanFile")}</p>;
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollRef}
        data-site-plan-scroll
        className={cn(
          "flex min-h-0 flex-1 overflow-auto overscroll-contain bg-[var(--shell-muted-bg)]",
          touchLocked ? "touch-none" : "touch-pan-x touch-pan-y",
        )}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onWheel={(e) => {
          if (!e.ctrlKey && !e.metaKey) return;
          e.preventDefault();
          zoomTo(zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
        }}
        onClickCapture={(e) => {
          if (suppressClick.current) {
            e.stopPropagation();
            e.preventDefault();
          }
        }}
      >
        <div className="m-auto shrink-0 p-3" style={{ width: surfaceWidth + 2 * SURFACE_GAP }}>
          <div
            ref={surfaceRef}
            data-site-plan-surface
            className="relative bg-white shadow-sm"
            style={{ width: surfaceWidth, aspectRatio: aspect ? String(aspect) : undefined }}
            onPointerDown={onSurfacePointerDown}
            onClick={onSurfaceClick}
          >
            {kind === "image" ? (
              // eslint-disable-next-line @next/next/no-img-element -- signierte Plan-URL, Größe aus dem Bild
              <img
                src={url}
                alt=""
                draggable={false}
                className="pointer-events-none block w-full select-none"
                onLoad={(e) => {
                  const img = e.currentTarget;
                  if (img.naturalHeight > 0) setAspect(img.naturalWidth / img.naturalHeight);
                }}
                onError={() => setFailed(true)}
              />
            ) : (
              <canvas ref={canvasRef} className={cn("pointer-events-none block w-full", !aspect && "min-h-[50vh]")} />
            )}
            {aspect ? children : null}
          </div>
        </div>
      </div>
      {failed ? (
        <p className="absolute inset-x-0 top-3 mx-auto w-fit rounded-[5px] bg-[var(--shell-card-bg)] px-3 py-2 text-sm shadow">
          {t("sitePlan.renderFailed")}
        </p>
      ) : null}
      {interactive ? (
        <div className="absolute right-3 bottom-3 flex flex-col overflow-hidden rounded-[6px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] shadow-sm">
          <button
            type="button"
            aria-label={t("sitePlan.zoomIn")}
            className="flex size-10 items-center justify-center hover:bg-[var(--shell-nav-hover-bg)]"
            onClick={() => zoomTo(zoom * 1.4)}
          >
            <Plus className="size-4" strokeWidth={1.5} aria-hidden />
          </button>
          <button
            type="button"
            aria-label={t("sitePlan.zoomOut")}
            className="flex size-10 items-center justify-center border-t border-[var(--shell-border-subtle)] hover:bg-[var(--shell-nav-hover-bg)]"
            onClick={() => zoomTo(zoom / 1.4)}
          >
            <Minus className="size-4" strokeWidth={1.5} aria-hidden />
          </button>
          <button
            type="button"
            aria-label={t("sitePlan.zoomFit")}
            className="flex size-10 items-center justify-center border-t border-[var(--shell-border-subtle)] hover:bg-[var(--shell-nav-hover-bg)]"
            onClick={() => zoomTo(1)}
          >
            <Scan className="size-4" strokeWidth={1.5} aria-hidden />
          </button>
        </div>
      ) : null}
    </div>
  );
}
