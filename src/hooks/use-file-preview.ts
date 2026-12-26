"use client";

import { useCallback, useState } from "react";
import { shouldOpenFilePreview } from "@/lib/files/preview-kind";
import {
  triggerNativeFileDownload,
  type FilePreviewTarget,
} from "@/lib/files/open-named-file";

export function useFilePreview() {
  const [target, setTarget] = useState<FilePreviewTarget | null>(null);
  const openFile = useCallback((next: FilePreviewTarget) => {
    if (shouldOpenFilePreview(next.fileName)) setTarget(next);
    else {
      setTarget(null);
      triggerNativeFileDownload(next.downloadHref);
    }
  }, []);
  const close = useCallback(() => setTarget(null), []);
  return { target, openFile, close };
}
