"use client";

import * as React from "react";

type SupportTicketDialogContextValue = {
  ticketId: string | null;
  openTicket: (ticketId: string) => void;
  closeTicket: () => void;
};

const SupportTicketDialogContext = React.createContext<SupportTicketDialogContextValue | null>(
  null,
);

export function SupportTicketDialogProvider({
  children,
  initialTicketId = null,
}: {
  children: React.ReactNode;
  initialTicketId?: string | null;
}) {
  const [ticketId, setTicketId] = React.useState<string | null>(initialTicketId);
  const openTicket = React.useCallback((id: string) => {
    setTicketId(id);
  }, []);
  const closeTicket = React.useCallback(() => {
    setTicketId(null);
  }, []);
  const value = React.useMemo(
    () => ({ ticketId, openTicket, closeTicket }),
    [ticketId, openTicket, closeTicket],
  );

  return (
    <SupportTicketDialogContext.Provider value={value}>
      {children}
    </SupportTicketDialogContext.Provider>
  );
}

export function useSupportTicketDialog(): SupportTicketDialogContextValue {
  const ctx = React.useContext(SupportTicketDialogContext);
  if (!ctx) {
    throw new Error("useSupportTicketDialog must be used within SupportTicketDialogProvider");
  }
  return ctx;
}

export function useOpenSupportTicket(): (ticketId: string) => void {
  const ctx = React.useContext(SupportTicketDialogContext);
  return React.useCallback(
    (ticketId: string) => {
      ctx?.openTicket(ticketId);
    },
    [ctx],
  );
}
