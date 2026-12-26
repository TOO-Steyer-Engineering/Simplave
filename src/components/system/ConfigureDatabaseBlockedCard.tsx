"use client";

import * as React from "react";
import { useT } from "@/i18n/useT";
import { StatusBadge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button-classes";
import { ConfigurePanelShell } from "@/components/system/ConfigurePanelShell";
import {
  useRegisterInstallerTabBadges,
  type InstallerTabId,
  type InstallerTabBadge,
} from "@/components/system/configure-installer-tab-badges";

type ConfigureDatabaseBlockedCardProps = {
  className?: string;
  embedded?: boolean;
  tabId: InstallerTabId;
  titleKey: string;
  subtitleKey: string;
};

export function ConfigureDatabaseBlockedCard({
  className,
  embedded = false,
  tabId,
  titleKey,
  subtitleKey,
}: ConfigureDatabaseBlockedCardProps) {
  const t = useT();

  const installerTabBadges = React.useMemo<InstallerTabBadge[]>(
    () => [
      {
        ok: false,
        label: t("configureInstaller.databaseRequiredBadge"),
        hint: t("configureInstaller.tabBadgeHints.databaseRequired"),
      },
    ],
    [t],
  );
  useRegisterInstallerTabBadges(tabId, embedded ? installerTabBadges : null);

  return (
    <ConfigurePanelShell
      embedded={embedded}
      className={className}
      header={
        <>
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-[var(--shell-text-primary)]">{t(titleKey)}</h2>
            <p className="text-xs text-[var(--shell-text-muted)]">{t(subtitleKey)}</p>
          </div>
          {!embedded ? (
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge ok={false}>{t("configureInstaller.databaseRequiredBadge")}</StatusBadge>
            </div>
          ) : null}
        </>
      }
      status={
        <p className="text-sm leading-6 text-[var(--shell-text-secondary)]">
          {t("configureInstaller.waitingForDatabase")}
        </p>
      }
      footer={
        <button
          type="button"
          disabled
          className={buttonClasses({ variant: "primary", className: "opacity-50" })}
        >
          {t("configureInstaller.setupLocked")}
        </button>
      }
    />
  );
}
