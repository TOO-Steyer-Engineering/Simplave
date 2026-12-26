"use client";

/**
 * Dateien aus dem Betriebssystem auf den offenen Ordner ablegen.
 *
 * Nur mit Schreibrecht aktiv -- der Aufrufer entscheidet das. Ohne `preventDefault`
 * auf `dragover` nimmt der Browser die Datei selbst und der Explorer sieht nichts.
 */
import { useRef, useState, type DragEvent, type ReactNode } from "react";

import { useI18n } from "@/i18n/I18nProvider";
import { cn } from "@/lib/utils";

function hasOsFiles(event: DragEvent): boolean {
  const types = event.dataTransfer?.types;
  if (!types) return false;
  return Array.from(types).includes("Files");
}

function filesFrom(event: DragEvent): File[] {
  const transfer = event.dataTransfer;
  if (!transfer) return [];
  const fromList = transfer.files ? Array.from(transfer.files) : [];
  const fromItems =
    transfer.items && fromList.length === 0
      ? Array.from(transfer.items)
          .filter((item) => item.kind === "file")
          .map((item) => item.getAsFile())
          .filter((file): file is File => file !== null)
      : [];
  return [...fromList, ...fromItems].filter((file) => {
    const relative = file.webkitRelativePath;
    return !relative || relative === file.name;
  });
}

export function FilesDropZone({
  enabled,
  onFiles,
  children,
}: {
  enabled: boolean;
  onFiles: (files: File[]) => void;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const depth = useRef(0);
  const [active, setActive] = useState(false);

  const clear = () => {
    depth.current = 0;
    setActive(false);
  };

  return (
    <div
      data-slot="files-drop-zone"
      className="relative flex min-h-0 min-w-0 flex-1 flex-col"
      onDragEnter={(event) => {
        if (!enabled || !hasOsFiles(event)) return;
        event.preventDefault();
        depth.current += 1;
        setActive(true);
      }}
      onDragOver={(event) => {
        if (!enabled || !hasOsFiles(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={() => {
        if (!enabled) return;
        depth.current -= 1;
        if (depth.current <= 0) clear();
      }}
      onDrop={(event) => {
        if (!enabled) return;
        event.preventDefault();
        event.stopPropagation();
        clear();
        if (!hasOsFiles(event)) return;
        const files = filesFrom(event);
        if (files.length > 0) onFiles(files);
      }}
    >
      {children}
      {active ? (
        <div
          className={cn(
            "pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-xl",
            "border-2 border-dashed border-[var(--theme-brand-primary)] bg-[var(--theme-selected-bg)]/80",
            "text-sm font-medium text-[var(--theme-brand-primary)]",
          )}
        >
          {t("files.drop.active")}
        </div>
      ) : null}
    </div>
  );
}
