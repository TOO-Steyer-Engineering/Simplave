"use client";

import * as React from "react";
import { BadgeCheck, BadgeX } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { cn } from "@/lib/utils";
import { useClientMounted } from "@/lib/react/use-client-mounted";
import { useT } from "@/i18n/useT";
import {
  isConfigureInstallerFullyReady,
  type InstallerTabBadge,
  type InstallerTabId,
} from "@/lib/configure/installer-tab-badges";

export type { InstallerTabBadge, InstallerTabId } from "@/lib/configure/installer-tab-badges";

/** Verzögerung vor Tab-Badge-Updates, damit kurzzeitige Ladezustände nicht flackern. */
export const INSTALLER_TAB_BADGE_SYNC_DELAY_MS = 350;

type BadgesState = Partial<Record<InstallerTabId, InstallerTabBadge[]>>;

type SetInstallerTabBadges = (
  tab: InstallerTabId,
  next: InstallerTabBadge[] | null,
) => void;

const InstallerTabBadgesStateContext = React.createContext<BadgesState>({});
const SetInstallerTabBadgesContext = React.createContext<SetInstallerTabBadges | null>(
  null,
);

function badgesEqual(
  left: InstallerTabBadge[] | undefined,
  right: InstallerTabBadge[] | null | undefined,
): boolean {
  if (!left && !right) return true;
  if (!left || !right) return false;
  if (left.length !== right.length) return false;
  return left.every(
    (badge, index) =>
      badge.ok === right[index]?.ok &&
      badge.label === right[index]?.label &&
      badge.hint === right[index]?.hint,
  );
}

export function ConfigureInstallerTabBadgesProvider({
  children,
  initialTabBadges = {},
}: {
  children: React.ReactNode;
  initialTabBadges?: BadgesState;
}) {
  const [badges, setBadgesState] = React.useState<BadgesState>(initialTabBadges);
  const initialSerialized = JSON.stringify(initialTabBadges);

  React.useEffect(() => {
    setBadgesState(JSON.parse(initialSerialized) as BadgesState);
  }, [initialSerialized]);

  const setBadges = React.useCallback<SetInstallerTabBadges>((tab, next) => {
    setBadgesState((prev) => {
      if (!next || next.length === 0) {
        if (!(tab in prev)) return prev;
        const { [tab]: _removed, ...rest } = prev;
        return rest;
      }

      if (badgesEqual(prev[tab], next)) {
        return prev;
      }

      return { ...prev, [tab]: next };
    });
  }, []);

  return (
    <SetInstallerTabBadgesContext.Provider value={setBadges}>
      <InstallerTabBadgesStateContext.Provider value={badges}>
        {children}
      </InstallerTabBadgesStateContext.Provider>
    </SetInstallerTabBadgesContext.Provider>
  );
}

export function useConfigureInstallerTabBadges(): BadgesState {
  return React.useContext(InstallerTabBadgesStateContext);
}

export function useConfigureInstallerFullyReady(): boolean {
  const badges = useConfigureInstallerTabBadges();
  return React.useMemo(() => isConfigureInstallerFullyReady(badges), [badges]);
}

export function useSetInstallerTabBadges(): SetInstallerTabBadges {
  const setBadges = React.useContext(SetInstallerTabBadgesContext);
  if (!setBadges) {
    throw new Error("useSetInstallerTabBadges must be used within ConfigureInstallerTabBadgesProvider");
  }
  return setBadges;
}

type RegisterInstallerTabBadgesOptions = {
  /** Verzögert Badge-Updates (ms), um kurzzeitige Fehlzustände beim Tab-Wechsel zu vermeiden. */
  delayMs?: number;
};

/** Aktualisiert Tab-Badges solange die registrierende Komponente gemountet ist. */
export function useRegisterInstallerTabBadges(
  tab: InstallerTabId,
  badges: InstallerTabBadge[] | null,
  options?: RegisterInstallerTabBadgesOptions,
) {
  const setBadges = React.useContext(SetInstallerTabBadgesContext);
  const delayMs = options?.delayMs ?? 0;
  const serialized = React.useMemo(
    () => (badges ? JSON.stringify(badges) : null),
    [badges],
  );

  React.useEffect(() => {
    if (!setBadges || !serialized) return;

    const apply = () => {
      const next = JSON.parse(serialized) as InstallerTabBadge[];
      setBadges(tab, next);
    };

    if (delayMs <= 0) {
      apply();
      return;
    }

    const timeoutId = window.setTimeout(apply, delayMs);
    return () => window.clearTimeout(timeoutId);
  }, [setBadges, tab, serialized, delayMs]);
}

function InstallerTabBadgeIndicator({
  badges,
  t,
}: {
  badges: InstallerTabBadge[];
  t: ReturnType<typeof useT>;
}) {
  const failedCount = badges.filter((badge) => !badge.ok).length;
  const allOk = failedCount === 0;

  return (
    <span
      className={cn(
        "inline-flex min-h-5 min-w-5 items-center justify-center rounded-[3px] px-1.5 text-[11px] font-bold leading-none shadow-sm ring-2 ring-white/90",
        allOk ? "bg-[var(--status-ok)] text-white" : "bg-[var(--status-warn)] text-white",
      )}
      aria-label={
        allOk
          ? badges.map((badge) => badge.label).join(", ")
          : t("configureInstaller.tabBadgeOverlayIssues", { count: failedCount })
      }
    >
      {allOk ? (
        <BadgeCheck className="size-3" aria-hidden="true" />
      ) : (
        failedCount
      )}
    </span>
  );
}

function stopTabActivation(event: React.SyntheticEvent) {
  event.stopPropagation();
}

export function InstallerTabTriggerBadges({ badges }: { badges: InstallerTabBadge[] }) {
  const t = useT();
  const mounted = useClientMounted();

  const badgeAnchorProps = {
    className: "pointer-events-auto absolute -top-2 -right-1.5 z-[2] inline-flex",
    onClick: stopTabActivation,
    onPointerDown: stopTabActivation,
  };

  if (!mounted) {
    return (
      <span {...badgeAnchorProps}>
        <InstallerTabBadgeIndicator badges={badges} t={t} />
      </span>
    );
  }

  return (
    <HoverCard>
      <HoverCardTrigger
        delay={120}
        closeDelay={80}
        render={<span {...badgeAnchorProps} />}
      >
        <InstallerTabBadgeIndicator badges={badges} t={t} />
      </HoverCardTrigger>
      <HoverCardContent
        side="bottom"
        align="end"
        sideOffset={8}
        className="z-[60] w-64 space-y-2 p-3 text-left"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          {t("configureInstaller.tabBadgeOverlayTitle")}
        </p>
        <ul className="space-y-2">
          {badges.map((badge, index) => (
            <li key={`${badge.label}-${index}`} className="space-y-1">
              <Badge
                variant={badge.ok ? "success" : "neutral"}
                className="h-5 gap-1 px-2 py-0 text-[10px] font-semibold uppercase tracking-[0.08em]"
              >
                {badge.ok ? (
                  <BadgeCheck data-icon="inline-start" aria-hidden="true" />
                ) : (
                  <BadgeX data-icon="inline-start" aria-hidden="true" />
                )}
                {badge.label}
              </Badge>
              <p className="text-xs leading-relaxed text-muted-foreground">{badge.hint}</p>
            </li>
          ))}
        </ul>
      </HoverCardContent>
    </HoverCard>
  );
}
