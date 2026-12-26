"use client";

import { Flashlight, FlashlightOff, ScanBarcode, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useT } from "@/i18n/useT";
import { startLiveBarcodeScan, type LiveBarcodeScanHandle } from "@/lib/inventory/live-barcode-scan";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onClose: () => void;
  onDetected: (code: string) => void;
};

export function InventoryBarcodeScanner({ open, onClose, onDetected }: Props) {
  const t = useT();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanRef = useRef<LiveBarcodeScanHandle | null>(null);
  const detectedRef = useRef(false);
  const onDetectedRef = useRef(onDetected);
  const onCloseRef = useRef(onClose);
  onDetectedRef.current = onDetected;
  onCloseRef.current = onClose;
  const [starting, setStarting] = useState(false);
  const [ready, setReady] = useState(false);
  const [flash, setFlash] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState("");

  const stopCamera = () => {
    scanRef.current?.stop();
    scanRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    const video = videoRef.current;
    if (video) video.srcObject = null;
    setReady(false);
    setTorchOn(false);
    setTorchSupported(false);
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
      setStarting(false);
      setError(null);
      setManual("");
      setFlash(false);
      detectedRef.current = false;
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setError(t("inventory.scanUnavailable"));
      return;
    }

    let cancelled = false;
    detectedRef.current = false;
    setStarting(true);
    setReady(false);
    setError(null);

    void navigator.mediaDevices
      .getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      })
      .then(async (stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        if (cancelled) return;
        const handle = await startLiveBarcodeScan(video, stream, (code) => {
          if (detectedRef.current) return;
          detectedRef.current = true;
          if (typeof navigator.vibrate === "function") navigator.vibrate(40);
          setFlash(true);
          window.setTimeout(() => {
            onDetectedRef.current(code);
            onCloseRef.current();
          }, 180);
        });
        if (cancelled) {
          handle.stop();
          return;
        }
        scanRef.current = handle;
        setTorchSupported(handle.torchSupported);
        setStarting(false);
        setReady(true);
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setStarting(false);
        const name = cause instanceof DOMException ? cause.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setError(t("inventory.scanPermissionDenied"));
        } else {
          setError(t("inventory.scanUnavailable"));
        }
      });

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, t]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  function applyManual() {
    const code = manual.trim();
    if (!code) return;
    onDetected(code);
    onClose();
  }

  async function toggleTorch() {
    const next = !torchOn;
    try {
      await scanRef.current?.setTorch(next);
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="inventory-barcode-scanner-title"
      data-inventory-barcode-scanner=""
      className="fixed inset-0 z-[60] flex flex-col bg-black text-white"
    >
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
          <div className="relative h-[42vw] max-h-52 w-[78vw] max-w-sm shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]">
            <span className="absolute top-0 left-0 h-8 w-8 rounded-tl-[6px] border-t-2 border-l-2 border-white" />
            <span className="absolute top-0 right-0 h-8 w-8 rounded-tr-[6px] border-t-2 border-r-2 border-white" />
            <span className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-[6px] border-b-2 border-l-2 border-white" />
            <span className="absolute bottom-0 right-0 h-8 w-8 rounded-br-[6px] border-b-2 border-r-2 border-white" />
          </div>
        </div>
        {flash ? (
          <div className="absolute inset-0 bg-white/80" aria-hidden />
        ) : null}
        {(starting || (!ready && !error)) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/70">
            <Spinner className="size-8 text-white" />
            <p className="text-sm text-white/80">{t("inventory.scanOverlayHint")}</p>
          </div>
        )}
      </div>

      <div
        className={cn(
          "flex shrink-0 flex-col gap-3 bg-black px-4 pt-3",
          "pb-[max(1rem,env(safe-area-inset-bottom))]",
        )}
      >
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="size-9 text-white hover:bg-white/15 hover:text-white"
            onClick={onClose}
            aria-label={t("inventory.scanClose")}
          >
            <X className="size-5" aria-hidden />
          </Button>
          <div className="min-w-0 flex-1">
            <p
              id="inventory-barcode-scanner-title"
              className="flex items-center gap-1.5 text-sm font-medium"
            >
              <ScanBarcode className="size-4" aria-hidden />
              {t("inventory.scanOverlayTitle")}
            </p>
            <p className="text-xs text-white/70">{t("inventory.scanOverlayHint")}</p>
          </div>
          {torchSupported ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 rounded-[2px] border-white/30 bg-transparent text-white hover:bg-white/15 hover:text-white"
              onClick={() => void toggleTorch()}
              aria-pressed={torchOn}
            >
              {torchOn ? (
                <FlashlightOff className="size-4" aria-hidden />
              ) : (
                <Flashlight className="size-4" aria-hidden />
              )}
              {t("inventory.scanTorch")}
            </Button>
          ) : null}
        </div>

        {error ? <p className="text-sm text-[var(--status-warn)]">{error}</p> : null}

        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            applyManual();
          }}
        >
          <Input
            value={manual}
            onChange={(event) => setManual(event.target.value)}
            placeholder={t("inventory.scanManualPlaceholder")}
            inputMode="numeric"
            autoComplete="off"
            className="h-11 min-h-11 border-white/25 bg-white/10 text-white placeholder:text-white/45"
            aria-label={t("inventory.scanManualPlaceholder")}
          />
          <Button
            type="submit"
            variant="default"
            className="h-11 min-h-11 rounded-[2px] px-3"
            disabled={!manual.trim()}
          >
            {t("inventory.scanManualApply")}
          </Button>
        </form>
      </div>
    </div>,
    document.body,
  );
}
