"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { useI18n } from "@/i18n/I18nProvider";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { getStoredSignatureAction, signTimesheetAction } from "./actions";
import { browserTimeZone } from "@/lib/regional/browser-time-zone";

const TS = "selfService.timesheet";

type Props = {
  open: boolean;
  onClose: () => void;
  employeeId: string;
  scope: import("@/lib/self-service/timesheet-scope").TimesheetScope;
  customerId: string | null;
  periodYear: number;
  periodMonth: number;
  onSigned: (warning?: string) => void;
};

type Step = "customer" | "employee";

export function SignatureCanvas({
  canvasRef,
  onDrawStart,
}: {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  onDrawStart: () => void;
}) {
  const drawingRef = React.useRef(false);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * window.devicePixelRatio;
    canvas.height = rect.height * window.devicePixelRatio;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#111827";
  }, [canvasRef]);

  function getPoint(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  }

  function handlePointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    drawingRef.current = true;
    canvas.setPointerCapture(event.pointerId);
    onDrawStart();
    const { x, y } = getPoint(event);
    ctx.beginPath();
    ctx.moveTo(x, y);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const { x, y } = getPoint(event);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function handlePointerUp(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    canvasRef.current?.releasePointerCapture(event.pointerId);
  }

  return (
    <canvas
      ref={canvasRef}
      className="h-40 w-full touch-none rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)]"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    />
  );
}

export function TimesheetSignDialog({
  open,
  onClose,
  employeeId,
  scope,
  customerId,
  periodYear,
  periodMonth,
  onSigned,
}: Props) {
  const { t } = useI18n();
  const [step, setStep] = React.useState<Step>("customer");
  const [customerPng, setCustomerPng] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [hasStroke, setHasStroke] = React.useState(false);
  const [signerName, setSignerName] = React.useState("");
  const [storedPng, setStoredPng] = React.useState<string | null>(null);
  const [useStored, setUseStored] = React.useState(true);
  const [rememberMine, setRememberMine] = React.useState(false);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setStep("customer");
    setCustomerPng(null);
    setError(null);
    setSubmitting(false);
    setHasStroke(false);
    setSignerName("");
    setUseStored(true);
    setRememberMine(false);
    setStoredPng(null);
    void getStoredSignatureAction(employeeId).then((res) => {
      if (res.ok) {
        setStoredPng(res.pngBase64);
        setRememberMine(!res.pngBase64);
      }
    });
  }, [open, employeeId]);

  function clearCanvas() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
  }

  function canvasToPng(): string | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    return canvas.toDataURL("image/png");
  }

  function handleCancel() {
    onClose();
  }

  async function handleNext() {
    if (!hasStroke) {
      setError(t(`${TS}.errors.blankSignature`));
      return;
    }
    const png = canvasToPng();
    if (!png) {
      setError(t(`${TS}.errors.blankSignature`));
      return;
    }
    setCustomerPng(png);
    setStep("employee");
    setHasStroke(false);
    setError(null);
    requestAnimationFrame(() => clearCanvas());
  }

  async function handleFinish() {
    const withStored = Boolean(storedPng && useStored);
    if (!withStored && !hasStroke) {
      setError(t(`${TS}.errors.blankSignature`));
      return;
    }
    const employeePng = withStored ? "" : canvasToPng();
    if (employeePng === null || !customerPng) {
      setError(t(`${TS}.errors.blankSignature`));
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const result = await signTimesheetAction({
        employeeId,
        scope,
        customerId,
        periodYear,
        periodMonth,
        customerPngBase64: customerPng,
        employeePngBase64: employeePng,
        customerSignerName: signerName,
        rememberEmployeeSignature: !withStored && rememberMine,
        timeZone: browserTimeZone(),
      });
      if (!result.ok) {
        const code = result.code;
        if (code === "BLANK_SIGNATURE") {
          setError(t(`${TS}.errors.blankSignature`));
        } else if (code === "NO_LINES") {
          setError(t(`${TS}.errors.noLines`));
        } else if (code === "NO_CUSTOMER") {
          setError(t(`${TS}.errors.noCustomer`));
        } else {
          setError(t(`${TS}.errors.signFailed`));
        }
        return;
      }
      onSigned(result.warning ? t(`${TS}.mirrorWarning`) : undefined);
      onClose();
    } catch {
      setError(t(`${TS}.errors.signFailed`));
    } finally {
      setSubmitting(false);
    }
  }

  const title =
    step === "customer"
      ? t(`${TS}.signDialog.customerStep`)
      : t(`${TS}.signDialog.employeeStep`);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && handleCancel()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <ModalDialogBody className="space-y-3">
          <p className="text-sm text-[var(--shell-text-secondary)]">{t(`${TS}.signDialog.hint`)}</p>
          {step === "employee" && storedPng ? (
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={useStored} onCheckedChange={(v) => setUseStored(v === true)} />
              {t(`${TS}.signDialog.useStored`)}
            </label>
          ) : null}
          {step === "employee" && storedPng && useStored ? (
            // eslint-disable-next-line @next/next/no-img-element -- Data-URI der eigenen Unterschrift
            <img
              src={storedPng}
              alt={t(`${TS}.signDialog.storedAlt`)}
              className="h-40 w-full rounded-[5px] border border-[var(--shell-border-subtle)] bg-white object-contain p-2"
            />
          ) : (
            <SignatureCanvas
              key={step}
              canvasRef={canvasRef}
              onDrawStart={() => setHasStroke(true)}
            />
          )}
          {step === "customer" ? (
            <label className="grid gap-1.5">
              <span className="text-sm font-medium">{t(`${TS}.signDialog.signerName`)}</span>
              <Input
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                autoComplete="name"
                placeholder={t(`${TS}.signDialog.signerNamePlaceholder`)}
              />
            </label>
          ) : null}
          {step === "employee" && !(storedPng && useStored) ? (
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={rememberMine} onCheckedChange={(v) => setRememberMine(v === true)} />
              {t(`${TS}.signDialog.rememberMine`)}
            </label>
          ) : null}
          {error ? (
            <p className="text-sm text-[var(--status-bad-fg)]" role="alert">{error}</p>
          ) : null}
        </ModalDialogBody>
        <DialogFooter className="flex flex-wrap gap-2 sm:justify-between">
          <Button type="button" variant="outline" onClick={clearCanvas} disabled={submitting}>
            {t(`${TS}.signDialog.clear`)}
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="ghost" onClick={handleCancel} disabled={submitting}>
              {t(`${TS}.signDialog.cancel`)}
            </Button>
            {step === "customer" ? (
              <Button type="button" onClick={() => void handleNext()} disabled={submitting}>
                {t(`${TS}.signDialog.next`)}
              </Button>
            ) : (
              <Button type="button" onClick={() => void handleFinish()} disabled={submitting}>
                {submitting ? t("common.saving") : t(`${TS}.signDialog.finish`)}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
