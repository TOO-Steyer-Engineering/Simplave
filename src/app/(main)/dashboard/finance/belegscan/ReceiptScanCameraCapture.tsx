"use client";

import * as React from "react";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/I18nProvider";
import { cn } from "@/lib/utils";

const RS = "finance.receiptScan";

type Props = {
  active: boolean;
  disabled?: boolean;
  onCaptured: (file: File) => void;
  onCancel: () => void;
  onError: (message: string) => void;
  onFallback: () => void;
};

export function ReceiptScanCameraCapture({
  active,
  disabled = false,
  onCaptured,
  onCancel,
  onError,
  onFallback,
}: Props) {
  const { t } = useI18n();
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const [starting, setStarting] = React.useState(false);
  const [ready, setReady] = React.useState(false);

  const stopStream = React.useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    const video = videoRef.current;
    if (video) video.srcObject = null;
    setReady(false);
  }, []);

  React.useEffect(() => {
    if (!active) {
      stopStream();
      setStarting(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      onFallback();
      return;
    }

    let cancelled = false;
    setStarting(true);
    setReady(false);

    void navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        void video.play().then(() => {
          if (!cancelled) {
            setStarting(false);
            setReady(true);
          }
        });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setStarting(false);
        const name = error instanceof DOMException ? error.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          onError(t(`${RS}.errors.camera_permission`));
        } else {
          onError(t(`${RS}.errors.camera_unavailable`));
        }
        onFallback();
      });

    return () => {
      cancelled = true;
      stopStream();
      setStarting(false);
    };
  }, [active, onCancel, onError, onFallback, stopStream, t]);

  function capturePhoto() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !ready) return;

    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!width || !height) return;

    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, width, height);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          onError(t(`${RS}.errors.camera_unavailable`));
          return;
        }
        stopStream();
        onCaptured(new File([blob], `beleg-${Date.now()}.jpg`, { type: "image/jpeg" }));
      },
      "image/jpeg",
      0.92,
    );
  }

  function handleCancel() {
    stopStream();
    onCancel();
  }

  return (
    <div className="space-y-4">
      <div
        className={cn(
          "relative aspect-[4/3] overflow-hidden rounded-[5px] border border-[var(--shell-border-subtle)] bg-black",
        )}
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="h-full w-full object-cover"
        />
        {(starting || !ready) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/60 text-white">
            <Spinner className="size-8 text-white" />
            <p className="text-sm">{t(`${RS}.cameraStarting`)}</p>
          </div>
        )}
      </div>
      <p className="text-xs text-muted-foreground">{t(`${RS}.cameraPreviewHint`)}</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="flex-1"
          disabled={disabled || starting}
          onClick={handleCancel}
        >
          {t(`${RS}.cameraBack`)}
        </Button>
        <Button
          type="button"
          variant="default"
          size="sm"
          className="flex-1"
          disabled={disabled || !ready}
          onClick={capturePhoto}
        >
          {t(`${RS}.captureNow`)}
        </Button>
      </div>
      <canvas ref={canvasRef} className="hidden" aria-hidden />
    </div>
  );
}
