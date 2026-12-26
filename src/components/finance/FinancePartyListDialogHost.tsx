"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { CustomerFormDialog, type CustomerFormInitial } from "@/components/finance/CustomerFormDialog";
import {
  FinancePartyViewDialog,
  type FinancePartyViewData,
} from "@/components/finance/FinancePartyViewDialog";

type FinancePartyListDialogContextValue = {
  openCustomer: (customerId: string) => void;
};

const FinancePartyListDialogContext = createContext<FinancePartyListDialogContextValue | null>(null);

export function FinancePartyListDialogHost({
  children,
  customerViewById,
  canWrite = false,
}: {
  children: ReactNode;
  customerViewById: Record<string, CustomerFormInitial>;
  canWrite?: boolean;
}) {
  const [partyView, setPartyView] = useState<FinancePartyViewData | null>(null);
  const [customerEdit, setCustomerEdit] = useState<CustomerFormInitial | null>(null);

  const openCustomer = useCallback(
    (customerId: string) => {
      const view = customerViewById[customerId];
      if (view) {
        setPartyView({ type: "customer", ...view });
      }
    },
    [customerViewById],
  );

  const value = useMemo(() => ({ openCustomer }), [openCustomer]);

  return (
    <FinancePartyListDialogContext.Provider value={value}>
      {children}
      <FinancePartyViewDialog
        open={partyView !== null}
        onOpenChange={(open) => {
          if (!open) setPartyView(null);
        }}
        party={partyView}
        canWrite={canWrite}
        onEdit={
          partyView && canWrite && partyView.type === "customer"
            ? () => {
                setCustomerEdit(partyView);
                setPartyView(null);
              }
            : undefined
        }
      />
      {canWrite ? (
        <CustomerFormDialog
          open={customerEdit !== null}
          onOpenChange={(open) => {
            if (!open) setCustomerEdit(null);
          }}
          mode="edit"
          customer={customerEdit}
          navigateOnCreate={false}
        />
      ) : null}
    </FinancePartyListDialogContext.Provider>
  );
}

export function useFinancePartyListDialog() {
  const ctx = useContext(FinancePartyListDialogContext);
  if (!ctx) {
    throw new Error("useFinancePartyListDialog must be used within FinancePartyListDialogHost");
  }
  return ctx;
}
