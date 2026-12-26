export type InstallerDatabaseReadyInput = {
  configured: boolean;
  schemaReady: boolean;
  installedVersion?: string | null;
};

/** Freigabe für KI-, n8n- und Admin-Tabs im Einrichtungs-Assistenten. */
export function isConfigureInstallerDatabaseReady(
  input: InstallerDatabaseReadyInput,
): boolean {
  if (!input.configured) return false;
  if (input.schemaReady) return true;
  return Boolean(input.installedVersion);
}

export type DatabaseInstallerConnectionInput = InstallerDatabaseReadyInput & {
  activeProvider: string;
  containerRunning?: boolean;
};

/** „Verbunden“-Badge — deckungsgleich mit der Tab-Freigabe plus laufendem Self-Hosted-Container. */
export function isDatabaseInstallerConnected(
  input: DatabaseInstallerConnectionInput,
): boolean {
  if (!isConfigureInstallerDatabaseReady(input)) return false;
  if (input.activeProvider === "self_hosted" && typeof input.containerRunning === "boolean") {
    return input.containerRunning;
  }
  return true;
}
