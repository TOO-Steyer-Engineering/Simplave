import { createReadStream } from "node:fs";
import { access, mkdir, readdir, rm, stat, statfs } from "node:fs/promises";
import { constants } from "node:fs";
import { isAbsolute, join } from "node:path";
import type { Readable } from "node:stream";

import { formatBytes } from "../format-bytes";
import type { PreflightResult } from "../producers/types";
import type { BackupTarget, StoredBackup } from "./types";

const MINIMUM_ESTIMATE_BYTES = 1024 * 1024 * 1024; // 1 GB
export const BACKUP_FILE_PATTERN = /^backup-\d{4}-\d{2}-\d{2}-\d{4}\.zip$/;

/** Verhindert, dass ein manipulierter Dateiname aus dem Zielverzeichnis ausbricht. */
function assertSafeName(fileName: string): void {
  if (!BACKUP_FILE_PATTERN.test(fileName)) {
    throw new Error(`Ungültiger Sicherungsname: ${fileName}`);
  }
}

export function createLocalTarget(directory: string): BackupTarget {
  return {
    kind: "local",

    async preflight(estimatedBytes: number): Promise<PreflightResult> {
      if (!directory || !isAbsolute(directory)) {
        return { ok: false, message: "Das Zielverzeichnis muss ein absoluter Pfad sein." };
      }

      try {
        await mkdir(directory, { recursive: true });
      } catch {
        return { ok: false, message: `Das Zielverzeichnis „${directory}" konnte nicht angelegt werden.` };
      }

      try {
        await access(directory, constants.W_OK);
      } catch {
        return { ok: false, message: `Keine Schreibrechte im Zielverzeichnis „${directory}".` };
      }

      const required = Math.max(estimatedBytes, MINIMUM_ESTIMATE_BYTES);
      try {
        const stats = await statfs(directory);
        const free = Number(stats.bavail) * Number(stats.bsize);
        if (free < required) {
          return {
            ok: false,
            message: `Zu wenig freier Speicher: ${formatBytes(free)} verfügbar, ${formatBytes(required)} benötigt.`,
          };
        }
      } catch {
        // Kann der freie Platz nicht ermittelt werden, wird die Sicherung
        // nicht blockiert — der Schreibfehler würde ohnehin auffallen.
      }

      return { ok: true };
    },

    resolvePath(fileName: string): string {
      assertSafeName(fileName);
      return join(directory, fileName);
    },

    async list(): Promise<StoredBackup[]> {
      let entries: string[];
      try {
        entries = await readdir(directory);
      } catch {
        return [];
      }

      const backups: StoredBackup[] = [];
      for (const name of entries) {
        if (!BACKUP_FILE_PATTERN.test(name)) continue;
        try {
          const s = await stat(join(directory, name));
          backups.push({ fileName: name, bytes: s.size, createdAt: s.mtime });
        } catch {
          // Datei verschwand zwischen readdir und stat — überspringen.
        }
      }

      return backups.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    },

    async remove(fileName: string): Promise<void> {
      assertSafeName(fileName);
      await rm(join(directory, fileName), { force: true });
    },

    async openRead(fileName: string): Promise<Readable> {
      assertSafeName(fileName);
      return createReadStream(join(directory, fileName));
    },
  };
}
