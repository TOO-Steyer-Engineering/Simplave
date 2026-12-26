"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

import type { MailAccount } from "@/lib/mail/types";
import { ComposeDialog, type ComposePrefill } from "./ComposeDialog";

/**
 * App-weiter Compose-Zugang: erlaubt es, aus beliebigen Seiten (z. B. Kontakt-/
 * Kundendetails) den internen E-Mail-Compose-Dialog vorbefüllt zu öffnen —
 * inkl. optionaler Zuordnung (entityLink). Konten werden beim ersten Öffnen
 * client-seitig geladen. Der Dialog wird erst nach dem ersten Öffnen gemountet
 * (kein TipTap-Overhead auf jeder Seite).
 */

type MailComposeContextValue = {
  openCompose: (prefill?: ComposePrefill | null) => void;
};

const MailComposeContext = createContext<MailComposeContextValue | null>(null);

export function useMailCompose(): MailComposeContextValue | null {
  return useContext(MailComposeContext);
}

export function MailComposeProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [prefill, setPrefill] = useState<ComposePrefill | null>(null);
  const [accounts, setAccounts] = useState<MailAccount[]>([]);
  const [accountsLoaded, setAccountsLoaded] = useState(false);

  const openCompose = useCallback(
    (p?: ComposePrefill | null) => {
      setPrefill(p ?? null);
      setMounted(true);
      setOpen(true);
      if (!accountsLoaded) {
        void fetch("/api/mail/accounts")
          .then((r) => (r.ok ? r.json() : { accounts: [] }))
          .then((d: { accounts?: MailAccount[] }) => setAccounts(d.accounts ?? []))
          .catch(() => {})
          .finally(() => setAccountsLoaded(true));
      }
    },
    [accountsLoaded],
  );

  return (
    <MailComposeContext.Provider value={{ openCompose }}>
      {children}
      {mounted ? (
        <ComposeDialog
          open={open}
          onOpenChange={setOpen}
          accounts={accounts}
          prefill={prefill}
          onSent={() => {}}
        />
      ) : null}
    </MailComposeContext.Provider>
  );
}
