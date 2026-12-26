"use client";

import * as React from "react";

type DocumentSummarizeDialogContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
};

const DocumentSummarizeDialogContext =
  React.createContext<DocumentSummarizeDialogContextValue | null>(null);

export function DocumentSummarizeDialogProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const value = React.useMemo(() => ({ open, setOpen }), [open]);
  return (
    <DocumentSummarizeDialogContext.Provider value={value}>
      {children}
    </DocumentSummarizeDialogContext.Provider>
  );
}

export function useDocumentSummarizeDialog(): DocumentSummarizeDialogContextValue {
  const ctx = React.useContext(DocumentSummarizeDialogContext);
  if (!ctx) {
    throw new Error("useDocumentSummarizeDialog requires DocumentSummarizeDialogProvider");
  }
  return ctx;
}
