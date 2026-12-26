"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient as createSupabaseClient } from "@/lib/database/browser";
import { Routes } from "@/lib/routes";
import { useT } from "@/i18n/useT";
import { useIsMobile } from "@/hooks/use-mobile";
import { MOBILE_TAP_SECONDARY_TARGET_CLASS } from "@/lib/ui/mobile-tap";

type MfaStatus = {
  enrolled: boolean;
  deadline: string | null;
  grace_expired: boolean;
};

export function MfaReminderBanner() {
  const t = useT();
  const isMobile = useIsMobile();
  const [status, setStatus] = useState<MfaStatus | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const supabase = createSupabaseClient();
      const { data, error } = await supabase.rpc("get_my_mfa_status");
      if (!error && Array.isArray(data) && data.length > 0) {
        setStatus(data[0] as MfaStatus);
      }
    } catch {
      // Banner ist rein informativ – Fehler still ignorieren.
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Eingerichtet oder Frist abgelaufen (dann greift die harte Erzwingung im
  // Proxy) -> kein Banner.
  if (loading || dismissed || !status || status.enrolled || status.grace_expired) {
    return null;
  }

  const daysLeft = status.deadline
    ? Math.max(0, Math.ceil((new Date(status.deadline).getTime() - Date.now()) / 86_400_000))
    : null;

  const deadlineText =
    daysLeft != null && daysLeft <= 0
      ? t("security.banner.dueToday")
      : t("security.banner.daysLeft", { days: String(daysLeft ?? "") });

  const dismissButton = (
    <button
      onClick={() => setDismissed(true)}
      className={`inline-flex ${MOBILE_TAP_SECONDARY_TARGET_CLASS} shrink-0 items-center justify-center rounded-lg text-[var(--shell-text-muted)] hover:text-[var(--shell-text-secondary)]`}
      title={t("common.close")}
      aria-label={t("common.close")}
    >
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
      </svg>
    </button>
  );

  if (isMobile) {
    return (
      <div className="relative z-30 w-full px-3 pt-2">
        <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-[var(--status-warn-border)] bg-[var(--shell-card-bg)]/95 px-3 py-1 shadow-sm">
          <Link
            href={Routes.settings.app.security}
            className="min-w-0 flex-1 line-clamp-2 py-1 text-sm font-medium text-[var(--status-warn-fg)] underline underline-offset-2"
          >
            {deadlineText}
          </Link>
          {dismissButton}
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed right-4 top-20 z-30 w-full max-w-sm">
      <div className="pointer-events-auto rounded-lg border border-[var(--status-warn-border)] bg-[var(--shell-card-bg)]/95 p-4 shadow-lg backdrop-blur">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--status-warn-bg)] text-[var(--status-warn-fg)]">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-[var(--shell-text-primary)]">
              {t("security.banner.title")}
            </div>
            <p className="mt-0.5 text-sm text-[var(--shell-text-secondary)]">{deadlineText}</p>
            <Link
              href={Routes.settings.app.security}
              className="mt-2 inline-flex text-sm font-medium text-[var(--status-warn-fg)] underline underline-offset-4 hover:opacity-80"
            >
              {t("security.banner.setupNow")}
            </Link>
          </div>
          {dismissButton}
        </div>
      </div>
    </div>
  );
}
