"use client";

import { useCallback, useEffect, useState } from "react";
import { ReceiptScanUploadDialog } from "@/app/(main)/dashboard/finance/belegscan/ReceiptScanUploadDialog";
import { getReceiptScanDialogBootstrapAction } from "@/app/(main)/dashboard/finance/belegscan/actions";
import { useReceiptScanDialog } from "@/lib/finance/receipt-scan-dialog-context";

/** Dialog-Host außerhalb der mobilen Sidebar-Sheet (wie NotificationBell host). */
export function ReceiptScanDialogHost() {
  const { open, setOpen } = useReceiptScanDialog();
  const [aiEnabled, setAiEnabled] = useState(false);
  const [loading, setLoading] = useState(false);

  const refreshBootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getReceiptScanDialogBootstrapAction();
      setAiEnabled(res.ok ? res.aiEnabled : false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) void refreshBootstrap();
  }, [open, refreshBootstrap]);

  return (
    <ReceiptScanUploadDialog
      open={open}
      onOpenChange={setOpen}
      aiEnabled={loading ? false : aiEnabled}
      onCompleted={() => setOpen(false)}
    />
  );
}
