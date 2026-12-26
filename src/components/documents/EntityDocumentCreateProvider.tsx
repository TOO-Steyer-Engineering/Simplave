"use client";

import React from "react";
import { useRouter } from "next/navigation";
import {
  FinanceCreditNoteCreateDialog,
  FinanceDunningCreateDialog,
  FinanceInvoiceCreateDialog,
  FinanceOfferCreateDialog,
  FinanceOrderCreateDialog,
} from "@/components/finance/create/FinanceVertriebCreateDialogs";
import type { FinanceCoreDocumentKind } from "@/lib/finance/finance-core-document-kind";
import type {
  FinanceDocumentCreateDefaults,
  FinanceDocumentCreateFormOptions,
} from "@/lib/finance/finance-document-create-types";
import { financeCoreDocumentCreatedHref } from "@/lib/documents/entity-document-context";

type OpenKind = FinanceCoreDocumentKind;

type EntityDocumentCreateContextValue = {
  openDocumentCreate: (kind: OpenKind, defaults?: FinanceDocumentCreateDefaults) => void;
};

const EntityDocumentCreateContext = React.createContext<EntityDocumentCreateContextValue | null>(
  null,
);

type ActiveDialog = {
  kind: OpenKind;
  defaults?: FinanceDocumentCreateDefaults;
};

export function EntityDocumentCreateProvider({
  children,
  options,
  enabled = true,
}: {
  children: React.ReactNode;
  options: FinanceDocumentCreateFormOptions;
  enabled?: boolean;
}) {
  const router = useRouter();
  const [active, setActive] = React.useState<ActiveDialog | null>(null);

  const openDocumentCreate = React.useCallback(
    (kind: OpenKind, defaults?: FinanceDocumentCreateDefaults) => {
      if (!enabled) return;
      setActive({ kind, defaults });
    },
    [enabled],
  );

  const close = React.useCallback(() => setActive(null), []);

  const onCreated = React.useCallback(
    (result: { id: string; kind: FinanceCoreDocumentKind }) => {
      router.push(financeCoreDocumentCreatedHref(result.kind, result.id));
    },
    [router],
  );

  const value = React.useMemo(() => ({ openDocumentCreate }), [openDocumentCreate]);

  const dialogProps = {
    open: Boolean(active),
    onOpenChange: (open: boolean) => {
      if (!open) close();
    },
    options,
    defaults: active?.defaults,
    onCreated,
  };

  return (
    <EntityDocumentCreateContext.Provider value={value}>
      {children}
      {enabled ? (
        <>
          <FinanceOfferCreateDialog {...dialogProps} open={active?.kind === "offer"} />
          <FinanceOrderCreateDialog {...dialogProps} open={active?.kind === "order"} />
          <FinanceInvoiceCreateDialog {...dialogProps} open={active?.kind === "invoice"} />
          <FinanceCreditNoteCreateDialog {...dialogProps} open={active?.kind === "credit_note"} />
          <FinanceDunningCreateDialog {...dialogProps} open={active?.kind === "dunning"} />
        </>
      ) : null}
    </EntityDocumentCreateContext.Provider>
  );
}

export function useEntityDocumentCreate(): EntityDocumentCreateContextValue {
  const ctx = React.useContext(EntityDocumentCreateContext);
  if (!ctx) {
    throw new Error("useEntityDocumentCreate must be used within EntityDocumentCreateProvider");
  }
  return ctx;
}

export function useEntityDocumentCreateOptional(): EntityDocumentCreateContextValue | null {
  return React.useContext(EntityDocumentCreateContext);
}
