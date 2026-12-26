"use client";

/**
 * Hochladen: Dateiauswahl, Fortschritt, Abbruch.
 *
 * Der Upload selbst liegt in `useFilesUpload`, damit Ablegen auf die Tabelle
 * denselben Weg nimmt wie dieser Knopf.
 *
 * Sichtbar ist die Schaltflaeche nur mit `files.write` -- entschieden vom
 * Aufrufer, der das Recht kennt. Das Verbergen allein genuegt nicht: die Route
 * weist dieselbe Person noch einmal ab. Beides gilt, keines ersetzt das andere.
 *
 * `hideTrigger`: nur versteckte Dateiauswahl (+ Fortschritt), Ausloesen ueber
 * `openRef` (Erstellen-Menue / Rechtsklick).
 */

import { useEffect, useRef, type MutableRefObject } from "react";
import { Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useI18n } from "@/i18n/I18nProvider";
import { formatBytes } from "@/lib/backup/format-bytes";
import { MOBILE_TAP_TARGET_CLASS } from "@/lib/ui/mobile-tap";
import type { useFilesUpload } from "@/lib/files/use-files-upload";

export function FilesUploadButton({
  upload,
  iconOnly = false,
  hideTrigger = false,
  openRef,
}: {
  upload: ReturnType<typeof useFilesUpload>;
  /** Handy-Kopf: nur Icon, kein Text. */
  iconOnly?: boolean;
  /** Kein sichtbarer Knopf — Picker nur ueber `openRef` / Fortschrittsanzeige. */
  hideTrigger?: boolean;
  openRef?: MutableRefObject<(() => void) | null>;
}) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const { running, start } = upload;

  useEffect(() => {
    if (!openRef) return;
    const open = () => inputRef.current?.click();
    openRef.current = open;
    return () => {
      if (openRef.current === open) openRef.current = null;
    };
  }, [openRef]);

  if (running !== null) {
    // Eine leere Datei hat keinen Fortschritt, den man teilen koennte.
    const percent = running.total === 0 ? 100 : (running.sent / running.total) * 100;
    return (
      <div className="flex min-w-0 items-center gap-2">
        <span className="max-w-40 truncate text-xs text-muted-foreground">{running.name}</span>
        <Progress value={percent} className="w-24">
          <span className="sr-only">{t("files.actions.upload")}</span>
        </Progress>
        <span className="text-xs tabular-nums text-muted-foreground">
          {`${formatBytes(running.sent)} / ${formatBytes(running.total)}`}
        </span>
        <Button size="sm" variant="outline" onClick={() => running.controller.abort()}>
          {t("common.cancel")}
        </Button>
      </div>
    );
  }

  return (
    <span className={hideTrigger ? "absolute" : "relative inline-flex shrink-0"}>
      <input
        ref={inputRef}
        type="file"
        tabIndex={-1}
        aria-hidden="true"
        className="pointer-events-none absolute h-px w-px overflow-hidden opacity-0"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Zuruecksetzen, damit dieselbe Datei ein zweites Mal gewaehlt werden
          // kann: ohne das bliebe ein `change` fuer denselben Namen aus.
          event.target.value = "";
          if (file !== undefined) void start(file);
        }}
      />
      {hideTrigger ? null : (
        <Button
          size={iconOnly ? "icon" : "sm"}
          variant="outline"
          aria-label={t("files.actions.upload")}
          className={iconOnly ? MOBILE_TAP_TARGET_CLASS : undefined}
          onClick={() => inputRef.current?.click()}
        >
          {iconOnly ? <Upload /> : t("files.actions.upload")}
        </Button>
      )}
    </span>
  );
}
