"use client";

import * as React from "react";

import { getAiStatusAction } from "@/app/configure/database/ai-actions";
import {
  ensureSelfHostedDatabaseResumeAction,
  getDatabaseInstallerBadgeStatusAction,
} from "@/app/configure/database/docker-actions";
import { getNodeRedWizardStatusAction } from "@/app/configure/database/nodered-actions";
import {
  buildAiInstallerTabBadges,
  buildDatabaseInstallerTabBadges,
  buildNodeRedInstallerTabBadges,
} from "@/lib/configure/installer-tab-badges";
import { useT } from "@/i18n/useT";
import {
  INSTALLER_TAB_BADGE_SYNC_DELAY_MS,
  useSetInstallerTabBadges,
} from "@/components/system/configure-installer-tab-badges";

export function ConfigureInstallerTabStatusSync({
  databaseReady,
}: {
  databaseReady: boolean;
}) {
  const t = useT();
  const setBadges = useSetInstallerTabBadges();

  const refreshDatabase = React.useCallback(async () => {
    try {
      let status = await getDatabaseInstallerBadgeStatusAction();
      if (
        status.activeProvider === "self_hosted" &&
        status.configured &&
        status.containerRunning === false
      ) {
        await ensureSelfHostedDatabaseResumeAction();
        status = await getDatabaseInstallerBadgeStatusAction();
      }
      setBadges("database", buildDatabaseInstallerTabBadges(t, status));
    } catch {
      // Server-Initialwerte bleiben sichtbar.
    }
  }, [setBadges, t]);

  const refreshOptionalTabs = React.useCallback(async () => {
    if (!databaseReady) return;

    try {
      const [aiStatus, nodeRedStatus] = await Promise.all([
        getAiStatusAction(),
        getNodeRedWizardStatusAction(),
      ]);
      setBadges("ai", buildAiInstallerTabBadges(t, aiStatus));
      setBadges("n8n", buildNodeRedInstallerTabBadges(t, nodeRedStatus));
    } catch {
      // Status-Sync ist optional; Server-Initialwerte bleiben sichtbar.
    }
  }, [databaseReady, setBadges, t]);

  const refresh = React.useCallback(async () => {
    await refreshDatabase();
    await refreshOptionalTabs();
  }, [refreshDatabase, refreshOptionalTabs]);

  React.useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void refresh();
    }, INSTALLER_TAB_BADGE_SYNC_DELAY_MS);

    return () => window.clearTimeout(timeoutId);
  }, [refresh]);

  React.useEffect(() => {
    const onFocus = () => {
      window.setTimeout(() => {
        void refresh();
      }, INSTALLER_TAB_BADGE_SYNC_DELAY_MS);
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refresh]);

  return null;
}
