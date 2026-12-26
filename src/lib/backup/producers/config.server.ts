import { readFile } from "node:fs/promises";

import { getRuntimeConfigPath } from "@/lib/database/runtime.server";

import type { BackupProducer, PreflightResult, ProducerContext, ProducerResult } from "./types";

const PATH_IN_ARCHIVE = "config/runtime-config.json";

/**
 * Sichert die Laufzeit-Konfiguration EINSCHLIESSLICH Zugangsdaten — nur so ist
 * eine Installation ohne Nacharbeit wiederherstellbar. Das Archiv wird deshalb
 * mit Rechten 0600 abgelegt, und die Oberfläche weist darauf hin.
 */
export function createConfigProducer(): BackupProducer {
  return {
    component: "config",

    async preflight(): Promise<PreflightResult> {
      try {
        await readFile(getRuntimeConfigPath(), "utf8");
        return { ok: true };
      } catch {
        // Fehlt die Datei, ist die Installation über Umgebungsvariablen
        // konfiguriert. Das ist kein Fehler.
        return { ok: true };
      }
    },

    async produce(ctx: ProducerContext): Promise<ProducerResult> {
      let content: string;
      try {
        content = await readFile(getRuntimeConfigPath(), "utf8");
      } catch {
        return {
          component: "config",
          status: "skipped",
          path: null,
          sha256: null,
          bytes: null,
          message: "Keine Laufzeit-Konfigurationsdatei vorhanden (Konfiguration über Umgebungsvariablen).",
        };
      }

      const entry = await ctx.packer.addText(PATH_IN_ARCHIVE, content);

      return {
        component: "config",
        status: "done",
        path: entry.path,
        sha256: entry.sha256,
        bytes: entry.bytes,
        message: null,
      };
    },
  };
}
