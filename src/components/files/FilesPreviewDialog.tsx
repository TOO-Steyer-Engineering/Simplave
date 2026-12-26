"use client";

/**
 * Zeigt den Inhalt einer Datei, statt ihn herunterzuladen.
 *
 * Bilder und PDF kommen als `inline` von `/api/files/download`. Text wird
 * geholt und in einem `pre` gezeigt -- nicht als HTML. Office (Word, Excel,
 * PowerPoint) lädt der Dialog als Bytes in die Office-Fläche, bis 25 MB.
 * Was die Positivliste nicht kennt (Archive, HTML), bleibt ein Hinweis plus
 * Download.
 */

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { OfficeDocumentSurface } from "@/components/office/OfficeDocumentSurface";
import { OfficeZoomGestureLayer } from "@/components/office/office-zoom-gestures";
import { OfficeZoomButtons } from "@/components/office/OfficeZoomToolbar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  financeViewDialogContentClass,
  financeViewDialogFooterClass,
  financeViewDialogHeaderClass,
} from "@/components/finance/FinanceViewDialogParts";
import { useIsMobile } from "@/hooks/use-mobile";
import { useI18n } from "@/i18n/I18nProvider";
import { filesPreviewKind } from "@/lib/files/preview-kind";
import { OFFICE_MAX_BYTES } from "@/lib/office/content-url";
import { resolveOfficeKind } from "@/lib/office/formats";
import { nextOfficeZoom } from "@/lib/office/zoom";

const TEXT_LIMIT = 200_000;

export function FilesPreviewDialog({
  fileName,
  sizeBytes = 0,
  downloadHref,
  previewHref,
  openPageHref,
  onClose,
}: {
  fileName: string | null;
  sizeBytes?: number;
  downloadHref: string;
  previewHref: string;
  openPageHref?: string;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const isMobile = useIsMobile();
  const kind = fileName ? filesPreviewKind(fileName) : "none";
  const open = fileName !== null;
  const [text, setText] = useState<string | null>(null);
  const [officeBytes, setOfficeBytes] = useState<ArrayBuffer | null>(null);
  const [officeMime, setOfficeMime] = useState("");
  const [failed, setFailed] = useState(false);
  const [tooLarge, setTooLarge] = useState(false);
  const [scale, setScale] = useState(1);
  const [imageFullscreen, setImageFullscreen] = useState(false);

  useEffect(() => {
    setImageFullscreen(false);
  }, [fileName]);

  useEffect(() => {
    if (!imageFullscreen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setImageFullscreen(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [imageFullscreen]);

  useEffect(() => {
    setScale(1);
    if (!fileName || kind !== "text") {
      setText(null);
      if (kind !== "office") setFailed(false);
      return;
    }
    const ac = new AbortController();
    setText(null);
    setFailed(false);
    void fetch(previewHref, { signal: ac.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("preview");
        return response.text();
      })
      .then((body) => {
        setText(body.length > TEXT_LIMIT ? body.slice(0, TEXT_LIMIT) : body);
      })
      .catch(() => {
        if (ac.signal.aborted) return;
        setFailed(true);
      });
    return () => ac.abort();
  }, [fileName, kind, previewHref]);

  useEffect(() => {
    if (!fileName || kind !== "office") {
      setOfficeBytes(null);
      setTooLarge(false);
      if (kind !== "text") setFailed(false);
      return;
    }
    if (sizeBytes > OFFICE_MAX_BYTES) {
      setOfficeBytes(null);
      setTooLarge(true);
      setFailed(false);
      return;
    }
    const ac = new AbortController();
    setOfficeBytes(null);
    setTooLarge(false);
    setFailed(false);
    setOfficeMime("");
    void fetch(previewHref, { credentials: "include", signal: ac.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("preview");
        const lengthHeader = response.headers.get("content-length");
        if (lengthHeader) {
          const length = Number(lengthHeader);
          if (Number.isFinite(length) && length > OFFICE_MAX_BYTES) {
            throw new Error("too-large");
          }
        }
        const bytes = await response.arrayBuffer();
        if (bytes.byteLength > OFFICE_MAX_BYTES) throw new Error("too-large");
        return { bytes, mimeType: response.headers.get("content-type") ?? "" };
      })
      .then((loaded) => {
        setOfficeBytes(loaded.bytes);
        setOfficeMime(loaded.mimeType);
      })
      .catch((error: unknown) => {
        if (ac.signal.aborted) return;
        if (error instanceof Error && error.message === "too-large") {
          setTooLarge(true);
          return;
        }
        setFailed(true);
      });
    return () => ac.abort();
  }, [fileName, kind, previewHref, sizeBytes]);

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent
        className={financeViewDialogContentClass}
        showFullscreenButton
        open={open}
        headerActions={
          kind === "office" ? (
            <OfficeZoomButtons
              scale={scale}
              onZoomIn={() => setScale((current) => nextOfficeZoom(current, 1))}
              onZoomOut={() => setScale((current) => nextOfficeZoom(current, -1))}
            />
          ) : null
        }
      >
        <DialogHeader className={financeViewDialogHeaderClass}>
          <DialogTitle>{fileName ?? t("files.preview.title")}</DialogTitle>
          <DialogDescription className="sr-only">{t("files.preview.title")}</DialogDescription>
        </DialogHeader>
        {kind === "office" ? (
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            {tooLarge ? (
              <p className="p-3 text-sm text-muted-foreground">{t("office.fileTooLarge")}</p>
            ) : failed ? (
              <p className="p-3 text-sm text-muted-foreground">{t("files.preview.loadFailed")}</p>
            ) : !officeBytes || !fileName ? (
              <p className="p-3 text-sm text-muted-foreground">{t("office.loading")}</p>
            ) : (
              <OfficeZoomGestureLayer
                scale={scale}
                onScale={setScale}
                className="h-full min-h-0 min-w-0 flex-1 overflow-hidden"
              >
                <OfficeDocumentSurface
                  kind={resolveOfficeKind({ mimeType: officeMime, fileName })}
                  bytes={officeBytes}
                  fileName={fileName}
                  mimeType={officeMime}
                  compact
                  zoomScale={scale}
                />
              </OfficeZoomGestureLayer>
            )}
          </div>
        ) : (
          <ModalDialogBody>
            <div className="min-h-[12rem]">
              {kind === "image" ? (
                <>
                  {isMobile ? (
                    <button
                      type="button"
                      className="mx-auto block max-w-full cursor-zoom-in touch-manipulation border-0 bg-transparent p-0"
                      onClick={() => setImageFullscreen(true)}
                      aria-label={t("common.dialogExpandFullscreen")}
                    >
                      {/* Der Typ kommt von der Download-Route, nicht von oCIS. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={previewHref}
                        alt={fileName ?? ""}
                        className="mx-auto max-h-[70vh] max-w-full object-contain"
                      />
                    </button>
                  ) : (
                    // Der Typ kommt von der Download-Route, nicht von oCIS.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={previewHref}
                      alt={fileName ?? ""}
                      className="mx-auto max-h-[70vh] max-w-full object-contain"
                    />
                  )}
                  {imageFullscreen && isMobile
                    ? createPortal(
                        <div
                          data-files-image-fullscreen=""
                          className="fixed inset-0 z-[80] bg-black"
                          role="dialog"
                          aria-modal="true"
                          aria-label={fileName ?? t("files.preview.title")}
                        >
                          <button
                            type="button"
                            className="flex h-full w-full cursor-zoom-out items-center justify-center touch-manipulation border-0 bg-transparent p-0"
                            onClick={() => setImageFullscreen(false)}
                            aria-label={t("common.dialogExitFullscreen")}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={previewHref}
                              alt={fileName ?? ""}
                              className="max-h-full max-w-full object-contain"
                            />
                          </button>
                        </div>,
                        document.body,
                      )
                    : null}
                </>
              ) : null}
              {kind === "pdf" ? (
                <iframe
                  title={fileName ?? t("files.preview.title")}
                  src={previewHref}
                  className="h-[70vh] w-full rounded-md border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)]"
                />
              ) : null}
              {kind === "text" ? (
                failed ? (
                  <p className="text-sm text-muted-foreground">{t("files.preview.loadFailed")}</p>
                ) : text === null ? (
                  <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
                ) : (
                  <pre className="max-h-[70vh] overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted/40 p-3 text-xs">
                    {text}
                  </pre>
                )
              ) : null}
              {kind === "none" ? (
                <p className="text-sm text-muted-foreground">{t("files.preview.unavailable")}</p>
              ) : null}
            </div>
          </ModalDialogBody>
        )}
        <DialogFooter className={financeViewDialogFooterClass} bleed={false}>
          {fileName && downloadHref !== "" ? (
            <Button size="sm" nativeButton={false} render={<a href={downloadHref} download />}>
              {t("files.preview.openDownload")}
            </Button>
          ) : null}
          {openPageHref ? (
            <Button size="sm" nativeButton={false} render={<a href={openPageHref} />}>
              {t("files.openInFiles")}
            </Button>
          ) : null}
          <Button variant="outline" size="sm" onClick={onClose}>
            {t("common.close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
