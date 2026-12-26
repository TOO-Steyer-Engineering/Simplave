"use client";

import { useCallback, useEffect, useState } from "react";
import { DocumentSummarizeDialog } from "@/components/ai/DocumentSummarizeDialog";
import { getDocumentSummarizeBootstrapAction } from "@/lib/ai/document-summarize-actions.server";
import { useDocumentSummarizeDialog } from "@/lib/ai/document-summarize-dialog-context";

export function DocumentSummarizeDialogHost() {
  const { open, setOpen } = useDocumentSummarizeDialog();
  const [aiEnabled, setAiEnabled] = useState(false);
  const [ocrReady, setOcrReady] = useState(false);

  const refreshBootstrap = useCallback(async () => {
    const res = await getDocumentSummarizeBootstrapAction();
    if (res.ok) {
      setAiEnabled(res.aiEnabled);
      setOcrReady(res.ocrReady);
    } else {
      setAiEnabled(false);
      setOcrReady(false);
    }
  }, []);

  useEffect(() => {
    if (open) void refreshBootstrap();
  }, [open, refreshBootstrap]);

  return (
    <DocumentSummarizeDialog
      open={open}
      onOpenChange={setOpen}
      aiEnabled={aiEnabled}
      ocrReady={ocrReady}
    />
  );
}
