"use client";

import * as React from "react";

type ReceiptScanDialogContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
};

const ReceiptScanDialogContext = React.createContext<ReceiptScanDialogContextValue | null>(
  null,
);

export function ReceiptScanDialogProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const value = React.useMemo(() => ({ open, setOpen }), [open]);

  return (
    <ReceiptScanDialogContext.Provider value={value}>{children}</ReceiptScanDialogContext.Provider>
  );
}

export function useReceiptScanDialog(): ReceiptScanDialogContextValue {
  const ctx = React.useContext(ReceiptScanDialogContext);
  if (!ctx) {
    throw new Error("useReceiptScanDialog must be used within ReceiptScanDialogProvider");
  }
  return ctx;
}
