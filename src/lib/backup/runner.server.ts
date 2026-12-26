import type { ArchivePacker } from "@/lib/archive/packer.server";
import { buildManifest } from "@/lib/archive/manifest";
import type { ManifestComponent } from "@/lib/archive/types";

import type { BackupProducer, ProducerResult } from "./producers/types";
import { selectExpired, type RetentionRule } from "./retention";
import type { BackupTarget } from "./targets/types";

export type BackupJobStore = {
  createJob(input: { trigger: "manual" | "scheduled"; requestedBy: string | null }): Promise<string>;
  markRunning(jobId: string): Promise<void>;
  addItem(jobId: string, item: ProducerResult): Promise<void>;
  markCompleted(jobId: string, data: { fileName: string; bytes: number; sha256: string }): Promise<void>;
  markFailed(jobId: string, message: string): Promise<void>;
};

export type RunBackupDeps = {
  producers: BackupProducer[];
  target: BackupTarget;
  store: BackupJobStore;
  trigger: "manual" | "scheduled";
  requestedBy: string | null;
  now: () => Date;
  appVersion: string;
  readPostgresVersion: () => Promise<string | null>;
  openPacker: (absolutePath: string) => Promise<ArchivePacker>;
  retention: RetentionRule;
};

export type RunBackupResult = {
  ok: boolean;
  jobId: string | null;
  fileName?: string;
  message?: string;
};

function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

/** Erzeugt einen sortierbaren Dateinamen in lokaler Zeit. */
export function buildBackupFileName(timestamp: Date): string {
  const date = [
    timestamp.getFullYear(),
    twoDigits(timestamp.getMonth() + 1),
    twoDigits(timestamp.getDate()),
  ].join("-");
  const time = `${twoDigits(timestamp.getHours())}${twoDigits(timestamp.getMinutes())}`;
  return `backup-${date}-${time}.zip`;
}

function toManifestComponent(result: ProducerResult): ManifestComponent {
  return {
    component: result.component,
    path: result.path,
    sha256: result.sha256,
    bytes: result.bytes,
    status: result.status,
    message: result.message,
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Vermerkt einen Fehlschlag im Job-Speicher, wirft dabei aber selbst niemals.
 *
 * `runBackup` darf niemals werfen — auch nicht, weil das Festschreiben des
 * Fehlschlags selbst scheitert (Datenbank nicht erreichbar, Constraint
 * verletzt). In diesem Fall bleibt der ursprüngliche Fehler das Ergebnis,
 * das Scheitern der Buchführung wird nur protokolliert.
 */
async function markFailedSafely(
  store: BackupJobStore,
  jobId: string,
  message: string,
): Promise<void> {
  try {
    await store.markFailed(jobId, message);
  } catch (error) {
    console.warn(
      `Sicherungsauftrag ${jobId} konnte nicht als fehlgeschlagen vermerkt werden: ${errorMessage(error)}`,
    );
  }
}

/**
 * Führt einen vollständigen Sicherungslauf aus.
 *
 * Reihenfolge ist bewusst: ALLE Vorprüfungen zuerst. Erst wenn sie bestehen,
 * entsteht überhaupt eine Datei. Schlägt später etwas fehl, wird das
 * Teilarchiv gelöscht — ein halbes Backup, das wie ein gültiges aussieht,
 * ist gefährlicher als gar keines.
 *
 * Vertrag: diese Funktion wirft niemals. Jeder Fehlerpfad endet in einem
 * `RunBackupResult` mit `ok: false`, und der Job-Speicher wird dabei
 * bestmöglich auf `failed` gesetzt (siehe `markFailedSafely`).
 */
export async function runBackup(deps: RunBackupDeps): Promise<RunBackupResult> {
  // Ohne Job-Kennung (createJob noch nicht erfolgreich) gibt es nichts, das
  // auf "failed" gesetzt werden könnte — der äußere catch unterscheidet
  // danach, ob bereits eine Kennung vergeben wurde.
  let jobId: string | null = null;

  try {
    jobId = await deps.store.createJob({
      trigger: deps.trigger,
      requestedBy: deps.requestedBy,
    });
    // Ab hier steht die Kennung fest; als eigene Konstante gehalten, damit
    // sie in den verschachtelten Funktionen unten als sicher nicht-null gilt.
    const activeJobId = jobId;

    const fail = async (message: string): Promise<RunBackupResult> => {
      await markFailedSafely(deps.store, activeJobId, message);
      return { ok: false, jobId: activeJobId, message };
    };

    const lastSize = (await deps.target.list())[0]?.bytes ?? 0;
    const targetCheck = await deps.target.preflight(Math.round(lastSize * 1.2));
    if (!targetCheck.ok) return fail(targetCheck.message);

    for (const producer of deps.producers) {
      const check = await producer.preflight();
      if (!check.ok) return fail(check.message);
    }

    const timestamp = deps.now();
    const fileName = buildBackupFileName(timestamp);

    // Ab hier ist der Job als "running" markiert bzw. wird es gleich. Alles,
    // was danach schiefgehen kann — inklusive resolvePath/openPacker selbst —,
    // muss zu einem gelöschten Teilarchiv und einem "failed"-Job führen, nie
    // zu einer ungefangenen Ausnahme.
    let packer: ArchivePacker | null = null;

    try {
      await deps.store.markRunning(activeJobId);

      const targetPath = deps.target.resolvePath(fileName);
      packer = await deps.openPacker(targetPath);

      const components: ManifestComponent[] = [];
      for (const producer of deps.producers) {
        const result = await producer.produce({ packer });
        await deps.store.addItem(activeJobId, result);
        components.push(toManifestComponent(result));
      }

      const manifest = buildManifest({
        createdAt: timestamp,
        trigger: deps.trigger,
        appVersion: deps.appVersion,
        postgresVersion: await deps.readPostgresVersion(),
        components,
      });
      await packer.addText("manifest.json", JSON.stringify(manifest, null, 2));

      const total = await packer.finalize();

      // Sonderfall: Das Archiv ist an dieser Stelle bereits vollständig und
      // gültig auf der Platte. Scheitert nur noch das Festschreiben im
      // Job-Speicher, ist das ein Buchführungsproblem, kein Sicherungsproblem —
      // der Lauf bleibt erfolgreich, der Hinweis wandert ins `message`-Feld.
      let message: string | undefined;
      try {
        await deps.store.markCompleted(activeJobId, {
          fileName,
          bytes: total.bytes,
          sha256: total.sha256,
        });
      } catch (error) {
        console.warn(
          `Sicherungsauftrag ${activeJobId} wurde erstellt, aber der Verlaufseintrag konnte nicht abgeschlossen werden: ${errorMessage(error)}`,
        );
        message = "Die Sicherung wurde erfolgreich erstellt, aber der Verlaufseintrag konnte nicht aktualisiert werden.";
      }

      await applyRetention(deps, timestamp);

      return message
        ? { ok: true, jobId: activeJobId, fileName, message }
        : { ok: true, jobId: activeJobId, fileName };
    } catch (error) {
      if (packer) {
        try {
          await packer.abort();
        } catch (abortError) {
          console.warn(
            `Abbruch des Teilarchivs für Sicherungsauftrag ${activeJobId} fehlgeschlagen: ${errorMessage(abortError)}`,
          );
        }
      }
      return fail(errorMessage(error));
    }
  } catch (error) {
    // Deckt alles vor der eigentlichen Ausführung ab: createJob selbst,
    // target.list()/preflight() oder die Vorprüfungsschleife der Erzeuger
    // können ebenfalls werfen (statt regulär { ok: false } zu liefern) —
    // z. B. weil die Datenbank oder das Dateisystem nicht erreichbar sind.
    const message = errorMessage(error);
    if (jobId) {
      await markFailedSafely(deps.store, jobId, message);
    }
    return { ok: false, jobId, message };
  }
}

/**
 * Wendet die Aufbewahrung an, nachdem der Lauf erfolgreich war.
 *
 * Fragt `target.list()` bewusst frisch ab, statt den gerade erzeugten Stand
 * synthetisch nachzutragen: Ein reales Ziel hat die soeben geschriebene Datei
 * zu diesem Zeitpunkt längst auf der Platte und liefert sie mit — ein
 * nachträglich eingefügter Kandidat würde die indexbasierte `keepCount`-
 * Zählung verfälschen und einen Stand zu viel löschen.
 *
 * Jeder Löschversuch wird einzeln abgesichert: Scheitert das Entfernen eines
 * Standes, wird das protokolliert, aber die übrigen fälligen Stände werden
 * trotzdem gelöscht — ein einzelner hängender Stand darf die Rotation nicht
 * für alle anderen blockieren.
 */
async function applyRetention(deps: RunBackupDeps, now: Date): Promise<void> {
  try {
    const stored = await deps.target.list();
    const candidates = stored.map((s) => ({ id: s.fileName, createdAt: s.createdAt }));

    for (const expired of selectExpired(candidates, deps.retention, now)) {
      try {
        await deps.target.remove(expired.id);
      } catch (error) {
        console.warn(`Abgelaufener Sicherungsstand „${expired.id}" konnte nicht gelöscht werden: ${errorMessage(error)}`);
      }
    }
  } catch (error) {
    // Eine misslungene Rotation macht die erfolgreiche Sicherung nicht ungültig.
    console.warn(`Aufbewahrung konnte nicht angewendet werden: ${errorMessage(error)}`);
  }
}
