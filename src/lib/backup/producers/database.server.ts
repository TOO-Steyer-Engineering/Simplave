import { exec, execFile, spawn } from "node:child_process";
import { promisify } from "node:util";

import {
  getDatabaseRuntimeSettings,
  getRuntimeSelfHostedDockerConfig,
} from "@/lib/database/runtime.server";

import type { BackupProducer, PreflightResult, ProducerContext, ProducerResult } from "./types";

const execAsync = promisify(exec);
const execFileAsync = promisify(execFile);
const PATH_IN_ARCHIVE = "database/database.dump";

/**
 * Entfernt nur das Zugangswort aus der Verbindungszeichenfolge; alles andere
 * bleibt unverändert erhalten. Das Passwort darf nicht als Kommandozeilen-
 * Argument an den Kindprozess gehen — Argumente stehen über die Prozessliste
 * (z. B. `ps`) jedem Benutzer offen, Umgebungsvariablen eines fremden
 * Prozesses dagegen nicht; es wandert deshalb ausschließlich über
 * `PGPASSWORD` in dessen Umgebung. Der Rest der URL — Host, Port,
 * Benutzername, Datenbankname UND sämtliche Verbindungsparameter wie
 * `sslmode` — bleibt bewusst Teil der an `--dbname` übergebenen Zeichenfolge,
 * damit libpq sie wie gewohnt selbst auswertet. Eine Zerlegung in einzelne
 * PG*-Umgebungsvariablen würde solche Parameter stillschweigend verwerfen und
 * z. B. eine geforderte TLS-Verschlüsselung auf libpqs schwächeren
 * Standardwert `prefer` zurückfallen lassen. Wirft, wenn die Zeichenfolge
 * keine gültige URL ist.
 */
function resolveHostPgConnection(databaseUrl: string): {
  args: string[];
  env: Record<string, string>;
} {
  const url = new URL(databaseUrl);
  const password = url.password ? decodeURIComponent(url.password) : null;
  url.password = "";

  return {
    args: ["-Fc", "--dbname", url.toString()],
    env: password ? { PGPASSWORD: password } : {},
  };
}

/**
 * Ermittelt, wie pg_dump auszuführen ist.
 * - Verwalteter Container: im Container, damit die pg_dump-Version zum Server passt.
 * - Sonst: pg_dump im Systempfad gegen die konfigurierte Verbindung.
 */
async function resolveDumpCommand(): Promise<
  | { kind: "docker"; container: string; args: string[]; env: Record<string, string> }
  | { kind: "host"; args: string[]; env: Record<string, string> }
  | { kind: "none"; reason: string }
> {
  const settings = await getDatabaseRuntimeSettings();

  if (settings.provider === "self_hosted") {
    const stored = await getRuntimeSelfHostedDockerConfig();
    const container = stored?.containerName;
    const username = stored?.username;
    const databaseName = stored?.databaseName;

    if (container && username && databaseName) {
      return {
        kind: "docker",
        container,
        args: ["pg_dump", "-Fc", "-U", username, "-d", databaseName],
        env: { PGPASSWORD: stored?.password ?? "" },
      };
    }
  }

  if (settings.databaseUrl) {
    try {
      const { args, env } = resolveHostPgConnection(settings.databaseUrl);
      return { kind: "host", args, env };
    } catch {
      return {
        kind: "none",
        reason:
          "Die konfigurierte Datenbankverbindung ist keine gültige URL und kann nicht verwendet werden.",
      };
    }
  }

  return { kind: "none", reason: "Keine Datenbankverbindung konfiguriert." };
}

async function isHostPgDumpAvailable(): Promise<boolean> {
  try {
    await execAsync("pg_dump --version", { timeout: 10000 });
    return true;
  } catch {
    return false;
  }
}

export async function readPostgresVersion(): Promise<string | null> {
  const command = await resolveDumpCommand();
  try {
    if (command.kind === "docker") {
      // execFile statt Shell-Zeichenkette: der Containername läuft nicht
      // durch eine Shell und kann daher keine Befehle einschleusen.
      const { stdout } = await execFileAsync(
        "docker",
        ["exec", command.container, "postgres", "--version"],
        { timeout: 15000 },
      );
      return stdout.trim() || null;
    }
    if (command.kind === "host") {
      const { stdout } = await execFileAsync("pg_dump", ["--version"], { timeout: 10000 });
      return stdout.trim() || null;
    }
  } catch {
    return null;
  }
  return null;
}

export function createDatabaseProducer(): BackupProducer {
  return {
    component: "database",

    async preflight(): Promise<PreflightResult> {
      const command = await resolveDumpCommand();

      if (command.kind === "none") {
        return { ok: false, message: command.reason };
      }

      if (command.kind === "docker") {
        try {
          // execFile statt Shell-Zeichenkette: der Containername läuft nicht
          // durch eine Shell und kann daher keine Befehle einschleusen.
          await execFileAsync(
            "docker",
            ["exec", command.container, "pg_dump", "--version"],
            { timeout: 15000 },
          );
          return { ok: true };
        } catch {
          return {
            ok: false,
            message: `Der Datenbank-Container „${command.container}" ist nicht erreichbar. Prüfen Sie den Systemstatus.`,
          };
        }
      }

      if (!(await isHostPgDumpAvailable())) {
        return {
          ok: false,
          message: "pg_dump wurde im Systempfad nicht gefunden. Bitte PostgreSQL-Clientwerkzeuge installieren.",
        };
      }

      return { ok: true };
    },

    async produce(ctx: ProducerContext): Promise<ProducerResult> {
      const command = await resolveDumpCommand();
      if (command.kind === "none") {
        throw new Error(command.reason);
      }

      const child =
        command.kind === "docker"
          ? // "-e PGPASSWORD" OHNE "=Wert": docker übernimmt den Wert aus der
            // Umgebung des docker-Client-Prozesses (unten via `env` gesetzt)
            // und reicht ihn in den Container weiter. So steht das Zugangswort
            // an keiner Stelle im argv des Kindprozesses — die Prozessliste
            // (z. B. `ps`) zeigt es nicht.
            spawn(
              "docker",
              ["exec", "-e", "PGPASSWORD", command.container, ...command.args],
              {
                stdio: ["ignore", "pipe", "pipe"],
                env: { ...process.env, PGPASSWORD: command.env.PGPASSWORD },
              },
            )
          : // command.args enthält die Verbindungszeichenfolge OHNE Zugangswort
            // (siehe resolveHostPgConnection); das Wort selbst kommt allein
            // über PGPASSWORD in der Umgebung, nie als Kommandozeilen-Argument.
            spawn("pg_dump", command.args, {
              stdio: ["ignore", "pipe", "pipe"],
              env: { ...process.env, ...command.env },
            });

      let stderrOutput = "";
      child.stderr.on("data", (chunk: Buffer) => {
        stderrOutput += chunk.toString();
      });

      const exited = new Promise<void>((resolve, reject) => {
        child.on("error", reject);
        child.on("close", (code) => {
          if (code === 0) resolve();
          else reject(new Error(`pg_dump endete mit Code ${code}: ${stderrOutput.trim()}`));
        });
      });

      // addStream() und das Prozessende NEBENLÄUFIG abwarten, nicht
      // nacheinander, damit ein Fehler auf jeder der beiden Seiten zuverlässig
      // durchschlägt. Scheitert `addStream()` aus einem Grund, der NICHT vom
      // Kindprozess kommt (z. B. volle Zielplatte → Fatal-Error im Packer),
      // liest niemand mehr aus `child.stdout`: pg_dump bliebe dann mit vollem
      // Pipe-Puffer und offener Datenbankverbindung unbegrenzt im
      // Schreibaufruf hängen. Der `.catch()` unten beendet den Kindprozess in
      // JEDEM Fehlerfall, bevor der Fehler weitergereicht wird.
      const streamAdded = ctx.packer.addStream(PATH_IN_ARCHIVE, child.stdout);

      const [entry] = await Promise.all([streamAdded, exited]).catch((error: unknown) => {
        child.kill();
        throw error;
      });

      return {
        component: "database",
        status: "done",
        path: entry.path,
        sha256: entry.sha256,
        bytes: entry.bytes,
        message: null,
      };
    },
  };
}
