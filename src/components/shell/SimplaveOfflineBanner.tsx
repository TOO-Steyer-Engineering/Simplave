"use client";

import * as React from "react";
import { CloudOff } from "lucide-react";
import { useT } from "@/i18n/useT";

function subscribeOnline(onStoreChange: () => void) {
  window.addEventListener("online", onStoreChange);
  window.addEventListener("offline", onStoreChange);
  return () => {
    window.removeEventListener("online", onStoreChange);
    window.removeEventListener("offline", onStoreChange);
  };
}

export function useOnlineStatus(): boolean {
  return React.useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

export function SimplaveOfflineBanner() {
  const t = useT();
  const online = useOnlineStatus();
  const [dismissed, setDismissed] = React.useState(false);

  React.useEffect(() => {
    if (online) setDismissed(false);
  }, [online]);

  if (online || dismissed) return null;

  return (
    <div
      data-simplave-offline
      role="status"
      className="mx-4 mb-2.5 flex shrink-0 items-center gap-2.5 border border-[var(--tone-warn)] bg-[var(--tone-warn-fill)] px-2.5 py-2"
    >
      <CloudOff className="size-[17px] shrink-0 text-[var(--tone-warn)]" strokeWidth={1.5} aria-hidden />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[12.5px] font-semibold text-[var(--tone-warn)]">{t("nav.simplave.offline")}</span>
        <span className="text-[11.5px] text-[var(--color-neutral-700)]">{t("nav.simplave.offlineHint")}</span>
      </span>
      <button
        type="button"
        className="h-7 shrink-0 border border-[var(--tone-warn)] bg-transparent px-2.5 text-[11.5px] font-semibold text-[var(--tone-warn)]"
        onClick={() => {
          if (navigator.onLine) setDismissed(true);
          else window.dispatchEvent(new Event("online"));
        }}
      >
        {t("nav.simplave.retry")}
      </button>
    </div>
  );
}
