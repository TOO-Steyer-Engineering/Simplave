/** Ergebnis eines einzelnen Eintrags im Archiv. */
export type ArchiveEntry = {
  path: string;
  sha256: string;
  bytes: number;
};

export type ComponentStatus = "done" | "skipped" | "error";

export type ManifestComponent = {
  component: string;
  path: string | null;
  sha256: string | null;
  bytes: number | null;
  status: ComponentStatus;
  /** Grund bei "skipped" oder "error", sonst null. */
  message: string | null;
};

export const MANIFEST_VERSION = "1.0.0" as const;

export type BackupManifest = {
  manifest_version: typeof MANIFEST_VERSION;
  created_at: string;
  trigger: "manual" | "scheduled";
  app_version: string;
  postgres_version: string | null;
  components: ManifestComponent[];
};
