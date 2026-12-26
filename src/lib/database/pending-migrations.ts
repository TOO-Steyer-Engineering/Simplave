/**
 * Pending-Schema-Zähler: Dateien in database/migrations/ vs. gespeichertem
 * Snapshot und vs. echter supabase_migrations.schema_migrations.
 *
 * `db push` schreibt nur die Tabelle, nicht den Runtime-Snapshot — der Status
 * muss deshalb die Tabelle bevorzugen, sonst bleibt „1 pending“ stehen.
 */

export function countPendingFromInstalledVersion(
  localVersions: string[],
  installedVersion: string | null,
): number {
  if (localVersions.length === 0) return 0;
  if (!installedVersion) return localVersions.length;
  const installedIndex = localVersions.indexOf(installedVersion);
  if (installedIndex < 0) return localVersions.length;
  return Math.max(localVersions.length - installedIndex - 1, 0);
}

export function countPendingAgainstApplied(
  localVersions: string[],
  appliedVersions: Iterable<string>,
): number {
  const applied = new Set(appliedVersions);
  return localVersions.filter((version) => !applied.has(version)).length;
}

export type SchemaPendingResolution = {
  pendingCount: number;
  installedVersion: string | null;
  ready: boolean;
};

export function resolveSchemaPending(params: {
  localVersions: string[];
  storedInstalledVersion: string | null;
  dbAppliedVersions: string[] | null;
}): SchemaPendingResolution {
  const { localVersions, storedInstalledVersion, dbAppliedVersions } = params;
  if (dbAppliedVersions != null) {
    const pendingCount = countPendingAgainstApplied(localVersions, dbAppliedVersions);
    const applied = new Set(dbAppliedVersions);
    const installedVersion =
      [...localVersions].reverse().find((version) => applied.has(version)) ?? null;
    return {
      pendingCount,
      installedVersion,
      ready: pendingCount === 0,
    };
  }

  const pendingCount = countPendingFromInstalledVersion(localVersions, storedInstalledVersion);
  return {
    pendingCount,
    installedVersion: storedInstalledVersion,
    ready: pendingCount === 0,
  };
}
