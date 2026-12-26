"use client";

import type { ReactNode } from "react";
import { getISOWeek } from "date-fns";
import { useSimplaveLayout } from "@/hooks/use-mobile";
import { useLocale, useT } from "@/i18n/useT";

export function DashboardPageHeader({
  subtitle,
  trailing,
}: {
  subtitle?: string;
  trailing?: ReactNode;
}) {
  const t = useT();
  const locale = useLocale();
  const layout = useSimplaveLayout();
  if (layout !== "desktop" || !trailing) return null;

  const weekLabel = t("nav.simplave.week", { n: getISOWeek(new Date()) });
  const dateLabel = new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  return (
    <div
      data-simplave-module-page-header
      className="mb-4 flex shrink-0 items-start gap-3.5 border-b border-[var(--color-divider,var(--shell-border-subtle))] pb-4"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-[12.5px] text-[var(--color-neutral-700,var(--shell-text-secondary))]">
          {subtitle ?? `${dateLabel} · ${weekLabel}`}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">{trailing}</div>
    </div>
  );
}
