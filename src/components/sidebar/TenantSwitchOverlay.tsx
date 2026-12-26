"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Spinner } from "@/components/ui/spinner";
import { useT } from "@/i18n/useT";

/**
 * Sperrt die App, solange der Mandantenwechsel läuft: ohne das ließ sich während des
 * Ladens weiterklicken, und die Seiten zeigten noch Daten der alten Firma.
 */
export function TenantSwitchOverlay({ tenantName }: { tenantName: string | null }) {
  const t = useT();
  const [host, setHost] = React.useState<HTMLElement | null>(null);

  React.useEffect(() => {
    setHost(document.body);
  }, []);

  React.useEffect(() => {
    if (tenantName == null) return;
    const active = document.activeElement;
    if (active instanceof HTMLElement) active.blur();
    const blockKeys = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("keydown", blockKeys, true);
    return () => window.removeEventListener("keydown", blockKeys, true);
  }, [tenantName]);

  if (tenantName == null || host == null) return null;

  return createPortal(
    <div
      data-tenant-switch-overlay
      role="alertdialog"
      aria-modal="true"
      aria-busy="true"
      aria-labelledby="tenant-switch-title"
      aria-describedby="tenant-switch-hint"
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/35 p-4"
    >
      <div className="flex w-full max-w-sm flex-col items-center gap-3 rounded-[5px] border border-[var(--color-divider,var(--shell-border-subtle))] bg-[var(--color-bg,var(--shell-main-bg))] px-6 py-7 text-center shadow-lg">
        <Spinner className="size-6 text-[var(--theme-link)]" aria-hidden />
        <p id="tenant-switch-title" className="text-base font-semibold text-foreground">
          {t("nav.switchingTenant")}
        </p>
        <p id="tenant-switch-hint" className="text-sm text-muted-foreground">
          {t("nav.switchingTenantHint", { name: tenantName })}
        </p>
      </div>
    </div>,
    host,
  );
}
