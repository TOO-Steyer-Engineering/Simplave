"use client";
import { useEffect } from "react";
import { useT } from "@/i18n/useT";
import { buttonClasses } from "@/components/ui/button-classes";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { reloadOnceForStaleBuild } from "@/lib/app/stale-build-reload";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useT();
  useEffect(() => {
    if (reloadOnceForStaleBuild(error)) return;
    console.error("Dashboard error boundary:", error);
  }, [error]);
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-3 bg-[var(--shell-canvas-bg,#f8fafc)] p-6 text-[var(--shell-text-primary,#0f172a)]">
      <h1 className="text-xl font-semibold">{t("dashboard.error.title")}</h1>
      <p className="max-w-md text-center text-sm text-[var(--shell-text-secondary,#475569)]">
        {t("dashboard.error.message")}
      </p>
      {error.message ? (
        <pre className="max-w-lg whitespace-pre-wrap rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4 text-xs text-[var(--status-bad-fg)]">
          {error.message}
        </pre>
      ) : null}
      {error.digest ? (
        <p className="text-xs text-[var(--shell-text-secondary,#475569)]">
          {t("dashboard.error.digest")}: {error.digest}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <button
          onClick={() => reset()}
          className={buttonClasses({ variant: "primary", className: "mt-2" })}
        >
          {t("dashboard.error.retry")}
        </button>
        <Link
          href={Routes.dashboard}
          className="text-sm font-medium text-[var(--theme-brand-primary,#2563eb)] underline"
        >
          {t("common.back")}
        </Link>
      </div>
    </div>
  );
}
