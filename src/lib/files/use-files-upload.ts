"use client";

/**
 * Gemeinsamer Upload fuer Knopf und Ablegen: eine Datei nach der anderen,
 * sichtbarer Fortschritt, Abbruch ueber dasselbe Signal.
 */
import { useCallback, useRef, useState } from "react";

import {
  FilesUploadAborted,
  FilesUploadError,
  uploadFile,
  type FilesUploadTarget,
} from "@/lib/files/upload-client";

export type FilesUploadRunning = {
  name: string;
  sent: number;
  total: number;
  controller: AbortController;
};

export function useFilesUpload({
  target,
  onUploaded,
  onErrorCode,
}: {
  target: FilesUploadTarget | null;
  onUploaded: () => void;
  onErrorCode: (code: string | null) => void;
}) {
  const [running, setRunning] = useState<FilesUploadRunning | null>(null);
  const busy = useRef(false);

  const start = useCallback(
    async (file: File, destPath?: string) => {
      if (busy.current || target === null) return;
      const resolved =
        destPath === undefined
          ? target
          : "driveId" in target
            ? { driveId: target.driveId, path: destPath }
            : { ...target, path: destPath };
      if ("driveId" in resolved && resolved.driveId === "") return;
      busy.current = true;
      const controller = new AbortController();
      setRunning({ name: file.name, sent: 0, total: file.size, controller });
      onErrorCode(null);
      try {
        await uploadFile(
          file,
          resolved,
          {
            onProgress: (sent, total) =>
              setRunning((current) => (current === null ? null : { ...current, sent, total })),
          },
          { signal: controller.signal },
        );
        onUploaded();
      } catch (error) {
        if (error instanceof FilesUploadError) onErrorCode(error.code);
        else if (!(error instanceof FilesUploadAborted)) throw error;
      } finally {
        setRunning(null);
        busy.current = false;
      }
    },
    [target, onErrorCode, onUploaded],
  );

  const startMany = useCallback(
    async (files: File[], destPath?: string) => {
      for (const file of files) await start(file, destPath);
    },
    [start],
  );

  return { running, start, startMany };
}
