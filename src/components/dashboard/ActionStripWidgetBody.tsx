"use client";

import type { ComponentType } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarClock,
  ClipboardCheck,
  FileWarning,
  Receipt,
  Scale,
  UserCheck,
  Users,
} from "lucide-react";
import { useT } from "@/i18n/useT";
import type { DashboardActionItem } from "@/lib/dashboard/dashboard-action-items";
import type { ChartType } from "@/lib/dashboard/metric-types";
import { cn } from "@/lib/utils";

type ActionTone = "default" | "warning" | "critical";

const TONE_VALUE_CLASS: Record<ActionTone, string> = {
  default: "text-[var(--shell-text-primary)]",
  warning: "text-[var(--status-warn-fg)]",
  critical: "text-[var(--status-bad-fg)]",
};

const TONE_CARD_CLASS: Record<ActionTone, string> = {
  default: "",
  warning: "border-[var(--status-warn-border)]/80",
  critical: "border-[var(--status-bad-border)]/80",
};

function actionTone(itemId: string): ActionTone {
  if (
    itemId === "finance.overdueInvoices" ||
    itemId === "finance.apOverdueLiabilities" ||
    itemId === "projects.overdueMilestones"
  ) {
    return "critical";
  }
  if (
    itemId === "finance.dunningEligible" ||
    itemId === "finance.documentAttachmentBlockers" ||
    itemId === "hr.expiringQualifications"
  ) {
    return "warning";
  }
  return "default";
}

function actionIcon(itemId: string): ComponentType<{ className?: string; "aria-hidden"?: boolean }> {
  if (itemId.startsWith("finance.")) {
    if (itemId.includes("dunning")) return Scale;
    if (itemId.includes("documentAttachment")) return FileWarning;
    return Receipt;
  }
  if (itemId.startsWith("projects.")) {
    return itemId.includes("Milestones") ? CalendarClock : ClipboardCheck;
  }
  if (itemId.startsWith("hr.")) return Users;
  if (itemId.startsWith("manager.")) return UserCheck;
  return AlertTriangle;
}

function ActionStripChip({
  item,
  layout,
}: {
  item: DashboardActionItem;
  layout: ChartType;
}) {
  const t = useT();
  const tone = actionTone(item.id);
  const Icon = actionIcon(item.id);
  const isGrid = layout === "grid";

  return (
    <li className={isGrid ? "min-w-0" : "w-full"}>
      <Link
        href={item.href}
        className={cn(
          "ui-stat-card ui-card-hover flex no-underline",
          TONE_CARD_CLASS[tone],
          isGrid
            ? "h-full min-h-[3.75rem] min-w-0 flex-col justify-between sm:min-h-[4.5rem]"
            : "w-full min-h-[3rem] flex-row items-center justify-between gap-3",
        )}
      >
        {isGrid ? (
          <>
            <div className="flex items-start justify-between gap-2">
              <span className="ui-stat-card-label line-clamp-2">{t(item.labelKey)}</span>
              <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </div>
            <p className={cn("ui-stat-card-value mt-2 text-xl leading-none", TONE_VALUE_CLASS[tone])}>
              {item.count}
            </p>
          </>
        ) : (
          <>
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="ui-stat-card-label line-clamp-2 text-left">{t(item.labelKey)}</span>
            </div>
            <p className={cn("ui-stat-card-value shrink-0 text-lg tabular-nums", TONE_VALUE_CLASS[tone])}>
              {item.count}
            </p>
          </>
        )}
      </Link>
    </li>
  );
}

export function ActionStripWidgetBody({
  items,
  layout,
}: {
  items: DashboardActionItem[];
  layout: ChartType;
}) {
  const t = useT();
  const isGrid = layout === "grid";

  if (items.length === 0) {
    return <p className="text-sm text-[var(--shell-text-secondary)]">{t("dashboard.overview.action.empty")}</p>;
  }

  return (
    <ul
      className={
        isGrid
          ? "grid grid-cols-[repeat(auto-fit,minmax(7.5rem,1fr))] gap-2 sm:grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] sm:gap-3"
          : "flex flex-col gap-2"
      }
    >
      {items.map((item) => (
        <ActionStripChip key={item.id} item={item} layout={layout} />
      ))}
    </ul>
  );
}
