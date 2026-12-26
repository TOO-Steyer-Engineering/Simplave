import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";

import { DEFAULT_DATABASE_STACK_OPTIONS } from "@/lib/runtime/docker.server";

import type { BackupProducer, PreflightResult, ProducerContext, ProducerResult } from "./types";

const execFileAsync = promisify(execFile);
const PATH_IN_ARCHIVE = "files/storage.tar";
const STORAGE_PATH = "/var/lib/storage";

async function isStorageContainerRunning(container: string): Promise<boolean> {
  try {
    // execFile statt Shell-Zeichenkette: der Containername läuft nicht durch
    // eine Shell und kann daher keine Befehle einschleusen.
    const { stdout } = await execFileAsync(
      "docker",
      ["inspect", "-f", "{{.State.Running}}", container],
      { timeout: 15000 },
    );
    return stdout.trim() === "true";
  } catch {
    return false;
  }
}

/**
 * Sichert das Datei-Backend des Storage-Containers als tar.
 *
 * Fehlt der Container, gilt der Bestandteil als übersprungen — die Sicherung
 * bleibt erfolgreich. Eine Installation ohne Storage-Container hat schlicht
 * keine hochgeladenen Dateien.
 */
export function createFilesProducer(
  containerName: string = DEFAULT_DATABASE_STACK_OPTIONS.storageContainer,
): BackupProducer {
  return {
    component: "files",

    async preflight(): Promise<PreflightResult> {
      // Ein fehlender Container ist kein Grund, die Sicherung abzubrechen.
      return { ok: true };
    },

    async produce(ctx: ProducerContext): Promise<ProducerResult> {
      if (!(await isStorageContainerRunning(containerName))) {
        return {
          component: "files",
          status: "skipped",
          path: null,
          sha256: null,
          bytes: null,
          message: `Storage-Container „${containerName}" läuft nicht — keine Dateien gesichert.`,
        };
      }

      const child = spawn(
        "docker",
        ["exec", containerName, "tar", "-cf", "-", "-C", STORAGE_PATH, "."],
        { stdio: ["ignore", "pipe", "pipe"] },
      );

      let stderrOutput = "";
      child.stderr.on("data", (chunk: Buffer) => {
        stderrOutput += chunk.toString();
      });

      const exited = new Promise<void>((resolve, reject) => {
        child.on("error", reject);
        child.on("close", (code) => {
          if (code === 0) resolve();
          else reject(new Error(`tar endete mit Code ${code}: ${stderrOutput.trim()}`));
        });
      });

      // addStream() und das Prozessende NEBENLÄUFIG abwarten, nicht
      // nacheinander, damit ein Fehler auf jeder der beiden Seiten zuverlässig
      // durchschlägt. Scheitert `addStream()` aus einem Grund, der NICHT vom
      // Kindprozess kommt (z. B. volle Zielplatte → Fatal-Error im Packer),
      // liest niemand mehr aus `child.stdout`: tar bliebe dann mit vollem
      // Pipe-Puffer unbegrenzt im Schreibaufruf hängen. Der `.catch()` unten
      // beendet den Kindprozess in JEDEM Fehlerfall, bevor der Fehler
      // weitergereicht wird.
      const streamAdded = ctx.packer.addStream(PATH_IN_ARCHIVE, child.stdout);

      const [entry] = await Promise.all([streamAdded, exited]).catch((error: unknown) => {
        child.kill();
        throw error;
      });

      return {
        component: "files",
        status: "done",
        path: entry.path,
        sha256: entry.sha256,
        bytes: entry.bytes,
        message: null,
      };
    },
  };
}
