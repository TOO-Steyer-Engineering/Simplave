"use client";

import * as React from "react";
import { ImageUp, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { useI18n } from "@/i18n/I18nProvider";
import { appToast } from "@/lib/ui/app-toast";

import { deleteStoredSignatureAction, getStoredSignatureAction, saveStoredSignatureAction } from "./actions";
import { SignatureCanvas } from "./TimesheetSignDialog";

const TS = "selfService.timesheet";

/** Bild (Foto/Scan der Unterschrift) auf max. 900×300 verkleinern und als PNG zurückgeben. */
async function imageFileToPng(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("image"));
      el.src = url;
    });
    const scale = Math.min(1, 900 / img.width, 300 / img.height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    // Heller Hintergrund (Papier) wird durchsichtig, damit die Unterschrift auf der Linie sitzt.
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < data.data.length; i += 4) {
      const lum = 0.299 * data.data[i] + 0.587 * data.data[i + 1] + 0.114 * data.data[i + 2];
      if (lum > 200) data.data[i + 3] = 0;
    }
    ctx.putImageData(data, 0, 0);
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * „Meine Unterschrift“: einmal mit dem Finger zeichnen oder als Bild hochladen. Sie steht dann
 * auf jedem exportierten oder gesendeten Stundenzettel und beim Unterschreiben bereit.
 */
export function MySignatureDialog({
  open,
  onOpenChange,
  employeeId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId: string;
}) {
  const { t } = useI18n();
  const [stored, setStored] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [editing, setEditing] = React.useState(false);
  const [hasStroke, setHasStroke] = React.useState(false);
  const [uploaded, setUploaded] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const fileRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setLoading(true);
    setEditing(false);
    setHasStroke(false);
    setUploaded(null);
    void getStoredSignatureAction(employeeId).then((res) => {
      setLoading(false);
      const png = res.ok ? res.pngBase64 : null;
      setStored(png);
      setEditing(!png);
    });
  }, [open, employeeId]);

  function clear() {
    const canvas = canvasRef.current;
    canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
    setUploaded(null);
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      setUploaded(await imageFileToPng(file));
    } catch {
      appToast.error(t(`${TS}.mySignature.imageFailed`));
    }
  }

  async function save() {
    const png = uploaded ?? (hasStroke ? canvasRef.current?.toDataURL("image/png") : null);
    if (!png) {
      appToast.error(t(`${TS}.errors.blankSignature`));
      return;
    }
    setBusy(true);
    const res = await saveStoredSignatureAction({ employeeId, pngBase64: png }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      appToast.error(t(res?.code === "BLANK_SIGNATURE" ? `${TS}.errors.blankSignature` : `${TS}.mySignature.saveFailed`));
      return;
    }
    appToast.success(t(`${TS}.mySignature.saved`));
    setStored(png);
    setEditing(false);
  }

  async function remove() {
    setBusy(true);
    const res = await deleteStoredSignatureAction(employeeId).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      appToast.error(t(`${TS}.mySignature.saveFailed`));
      return;
    }
    setStored(null);
    setEditing(true);
  }

  const preview = "h-40 w-full rounded-[5px] border border-[var(--shell-border-subtle)] bg-white object-contain p-2";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t(`${TS}.mySignature.title`)}</DialogTitle>
        </DialogHeader>
        <ModalDialogBody className="space-y-3">
          <p className="text-sm text-[var(--shell-text-secondary)]">{t(`${TS}.mySignature.hint`)}</p>
          {loading ? (
            <div className="flex h-40 items-center justify-center">
              <Loader2 className="size-5 animate-spin text-muted-foreground" aria-hidden />
            </div>
          ) : !editing && stored ? (
            // eslint-disable-next-line @next/next/no-img-element -- Data-URI der eigenen Unterschrift
            <img src={stored} alt={t(`${TS}.signDialog.storedAlt`)} className={preview} />
          ) : uploaded ? (
            // eslint-disable-next-line @next/next/no-img-element -- lokal erzeugte Vorschau
            <img src={uploaded} alt={t(`${TS}.signDialog.storedAlt`)} className={preview} />
          ) : (
            <SignatureCanvas canvasRef={canvasRef} onDrawStart={() => setHasStroke(true)} />
          )}
          <input ref={fileRef} type="file" accept="image/png,image/jpeg" className="hidden" onChange={(e) => void onFile(e)} />
        </ModalDialogBody>
        <DialogFooter className="flex flex-wrap gap-2 sm:justify-between">
          {!editing && stored ? (
            <>
              <Button type="button" variant="outline" className="text-destructive" onClick={() => void remove()} disabled={busy}>
                {t("common.delete")}
              </Button>
              <Button type="button" onClick={() => setEditing(true)} disabled={busy}>
                {t(`${TS}.mySignature.replace`)}
              </Button>
            </>
          ) : (
            <>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={clear} disabled={busy}>
                  {t(`${TS}.signDialog.clear`)}
                </Button>
                <Button type="button" variant="outline" onClick={() => fileRef.current?.click()} disabled={busy}>
                  <ImageUp className="size-4" aria-hidden />
                  {t(`${TS}.mySignature.upload`)}
                </Button>
              </div>
              <Button type="button" onClick={() => void save()} disabled={busy}>
                {busy ? t("common.saving") : t("common.save")}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
