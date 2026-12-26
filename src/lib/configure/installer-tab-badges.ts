import type { AiStatusResult } from "@/app/configure/database/ai-actions";
import type { N8nStatusResult } from "@/app/configure/database/n8n-actions";
import type { NodeRedStatus } from "@/lib/automations/nodered.server";
import { isDatabaseInstallerConnected } from "@/lib/configure/installer-database-ready";
import type { ConfigureAdminSummary } from "@/lib/setup/first-setup.server";

export type InstallerTabId = "database" | "ai" | "n8n" | "admin";

export type InstallerTabBadge = {
  ok: boolean;
  label: string;
  hint: string;
};

export type InstallerTabBadgesState = Partial<Record<InstallerTabId, InstallerTabBadge[]>>;

export const INSTALLER_TAB_IDS: InstallerTabId[] = ["database", "ai", "n8n", "admin"];

/** Alle vier Installer-Tabs haben grüne Badges — Setup abgeschlossen. */
export function isConfigureInstallerFullyReady(
  badges: InstallerTabBadgesState,
): boolean {
  return INSTALLER_TAB_IDS.every((tabId) => {
    const tabBadges = badges[tabId];
    if (!tabBadges?.length) return false;
    return tabBadges.every((badge) => badge.ok);
  });
}

type Translate = (key: string, params?: Record<string, string | number>) => string;

type DatabaseBadgeInput = {
  configured: boolean;
  schemaReady: boolean;
  installedVersion?: string | null;
  containerRunning?: boolean;
  activeProvider: string;
};

export function buildDatabaseInstallerTabBadges(
  t: Translate,
  input: DatabaseBadgeInput,
): InstallerTabBadge[] {
  const activePillLabel = input.configured
    ? t("configureDatabase.status.active")
    : t("configureDatabase.status.inactive");

  const dbConnected = isDatabaseInstallerConnected(input);

  const connectedPillLabel = dbConnected
    ? t("configureDatabase.status.configured")
    : t("configureDatabase.status.notConfigured");

  return [
    {
      ok: input.configured,
      label: activePillLabel,
      hint: t("configureInstaller.tabBadgeHints.databaseActive"),
    },
    {
      ok: dbConnected,
      label: connectedPillLabel,
      hint: t("configureInstaller.tabBadgeHints.databaseConnected"),
    },
  ];
}

export function buildAiInstallerTabBadges(
  t: Translate,
  status: AiStatusResult,
): InstallerTabBadge[] {
  const enabled = status.config.enabled;
  const containerRunning = status.containerRunning;
  const statusPillLabel = enabled
    ? t("configureAi.status.enabled")
    : t("configureAi.status.disabled");
  const containerPillLabel = containerRunning
    ? t("configureAi.status.containerRunning")
    : t("configureAi.status.containerStopped");

  return [
    {
      ok: enabled,
      label: statusPillLabel,
      hint: t("configureInstaller.tabBadgeHints.aiEnabled"),
    },
    {
      ok: containerRunning,
      label: containerPillLabel,
      hint: t("configureInstaller.tabBadgeHints.aiContainer"),
    },
  ];
}

export function buildN8nInstallerTabBadges(
  t: Translate,
  status: N8nStatusResult,
): InstallerTabBadge[] {
  const enabled = status.enabled;
  const running = status.running;

  return [
    {
      ok: enabled,
      label: enabled
        ? t("configureN8n.status.enabled")
        : t("configureN8n.status.disabled"),
      hint: t("configureInstaller.tabBadgeHints.n8nEnabled"),
    },
    {
      ok: running,
      label: running
        ? t("configureN8n.status.running")
        : t("configureN8n.status.stopped"),
      hint: t("configureInstaller.tabBadgeHints.n8nRunning"),
    },
  ];
}

/** Automations-Tab (Node-RED — hat den n8n-Baustein aus Lizenzgruenden abgeloest). */
export function buildNodeRedInstallerTabBadges(
  t: Translate,
  status: NodeRedStatus,
): InstallerTabBadge[] {
  return [
    {
      ok: status.enabled,
      label: status.enabled
        ? t("configureNodeRed.status.enabled")
        : t("configureNodeRed.status.disabled"),
      hint: t("configureInstaller.tabBadgeHints.nodeRedEnabled"),
    },
    {
      ok: status.running,
      label: status.running
        ? t("configureNodeRed.status.containerRunning")
        : t("configureNodeRed.status.containerStopped"),
      hint: t("configureInstaller.tabBadgeHints.nodeRedRunning"),
    },
  ];
}

export function buildAdminInstallerTabBadges(
  t: Translate,
  summary: ConfigureAdminSummary,
): InstallerTabBadge[] {
  const statusPillLabel = summary.configured
    ? t("configureAdmin.status.configured")
    : t("configureAdmin.status.notConfigured");

  return [
    {
      ok: summary.configured,
      label: statusPillLabel,
      hint: t("configureInstaller.tabBadgeHints.adminConfigured"),
    },
  ];
}

export function buildBlockedInstallerTabBadges(t: Translate): InstallerTabBadge[] {
  return [
    {
      ok: false,
      label: t("configureInstaller.databaseRequiredBadge"),
      hint: t("configureInstaller.tabBadgeHints.databaseRequired"),
    },
  ];
}
