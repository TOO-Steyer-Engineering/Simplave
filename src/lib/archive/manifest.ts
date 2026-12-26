import { MANIFEST_VERSION, type BackupManifest, type ManifestComponent } from "./types";

export function buildManifest(input: {
  createdAt: Date;
  trigger: "manual" | "scheduled";
  appVersion: string;
  postgresVersion: string | null;
  components: ManifestComponent[];
}): BackupManifest {
  return {
    manifest_version: MANIFEST_VERSION,
    created_at: input.createdAt.toISOString(),
    trigger: input.trigger,
    app_version: input.appVersion,
    postgres_version: input.postgresVersion,
    components: input.components,
  };
}

export function parseManifest(raw: string): BackupManifest {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Manifest ist nicht lesbar (kein gültiges JSON).");
  }

  const candidate = parsed as Partial<BackupManifest>;
  if (candidate?.manifest_version !== MANIFEST_VERSION) {
    throw new Error(
      `Unbekannte Manifest-Version: ${String(candidate?.manifest_version)}. Erwartet: ${MANIFEST_VERSION}.`,
    );
  }

  return candidate as BackupManifest;
}

/**
 * Vergleicht die im Manifest hinterlegten Prüfsummen mit den tatsächlich
 * ermittelten. Übersprungene Komponenten bleiben außen vor.
 * Rückgabe: Pfade, die fehlen oder abweichen.
 */
export function findMismatchedComponents(
  manifest: BackupManifest,
  actualByPath: Record<string, string>,
): string[] {
  const mismatched: string[] = [];

  for (const component of manifest.components) {
    if (component.status !== "done" || component.path == null) continue;
    if (actualByPath[component.path] !== component.sha256) {
      mismatched.push(component.path);
    }
  }

  return mismatched;
}
