"use client";

import { useState, type ReactNode } from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import { nextOfficeZoom, OFFICE_ZOOM_MAX, OFFICE_ZOOM_MIN } from "@/lib/office/zoom";
import { OfficeZoomGestureLayer } from "@/components/office/office-zoom-gestures";

export function OfficeZoomButtons({
  scale,
  onZoomIn,
  onZoomOut,
}: {
  scale: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
}) {
  const t = useT();
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        disabled={scale <= OFFICE_ZOOM_MIN}
        aria-label={t("office.zoomOut")}
        title={t("office.zoomOut")}
        onClick={onZoomOut}
      >
        <Minus />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        disabled={scale >= OFFICE_ZOOM_MAX}
        aria-label={t("office.zoomIn")}
        title={t("office.zoomIn")}
        onClick={onZoomIn}
      >
        <Plus />
      </Button>
    </>
  );
}

export function OfficeZoomToolbar({
  scale,
  onZoomIn,
  onZoomOut,
  showZoom = true,
  children,
}: {
  scale: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  showZoom?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="flex shrink-0 items-center justify-center gap-1 border-b border-[var(--shell-border-subtle)] bg-[var(--shell-muted-bg)] px-2 py-1">
      {children}
      {showZoom ? <OfficeZoomButtons scale={scale} onZoomIn={onZoomIn} onZoomOut={onZoomOut} /> : null}
    </div>
  );
}

/** CSS-Transform-Zoom fuer HTML-Vorschauen (Word, Excel, Folien, Bilder). */
export function OfficeZoomFrame({
  children,
  initialScale = 1,
  scale: scaleProp,
  toolbarStart,
  showToolbar = true,
}: {
  children: ReactNode;
  initialScale?: number;
  /** Von außen gesteuert (z. B. Dialog-Header). Dann keine eigene Zoom-Leiste. */
  scale?: number;
  toolbarStart?: ReactNode;
  showToolbar?: boolean;
}) {
  const [internalScale, setInternalScale] = useState(initialScale);
  const scale = scaleProp ?? internalScale;
  const toolbarVisible = showToolbar && scaleProp == null;
  const setScale = scaleProp == null ? setInternalScale : null;
  const scaled = (
    <div style={{ width: `${scale * 100}%` }}>
      <div className="origin-top-left" style={officeZoomSurfaceStyle(scale)}>
        {children}
      </div>
    </div>
  );
  const body = setScale ? (
    <OfficeZoomGestureLayer scale={scale} onScale={setScale} className="min-h-0 flex-1 overflow-auto">
      {scaled}
    </OfficeZoomGestureLayer>
  ) : (
    <div className="min-h-0 flex-1 overflow-auto">{scaled}</div>
  );
  if (!toolbarVisible) {
    return <div className="flex h-full min-h-0 flex-col">{body}</div>;
  }
  return (
    <div className="flex h-full min-h-0 flex-col">
      <OfficeZoomToolbar
        scale={scale}
        onZoomIn={() => setInternalScale((current) => nextOfficeZoom(current, 1))}
        onZoomOut={() => setInternalScale((current) => nextOfficeZoom(current, -1))}
      >
        {toolbarStart}
      </OfficeZoomToolbar>
      {body}
    </div>
  );
}

export function officeZoomSurfaceStyle(scale: number): {
  width: string;
  transform: string;
  transformOrigin: string;
} {
  return {
    width: `${100 / scale}%`,
    transform: `scale(${scale})`,
    transformOrigin: "top left",
  };
}
