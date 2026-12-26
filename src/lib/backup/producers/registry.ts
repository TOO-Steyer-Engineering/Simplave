import { createConfigProducer } from "./config.server";
import { createDatabaseProducer } from "./database.server";
import { createFilesProducer } from "./files.server";
import type { BackupProducer } from "./types";

/**
 * Reihenfolge der Erzeuger. Die Datenbank zuerst: schlägt sie fehl, ist das
 * Archiv ohnehin wertlos und der Abbruch kostet am wenigsten Zeit.
 */
export function createDefaultProducers(): BackupProducer[] {
  return [createDatabaseProducer(), createFilesProducer(), createConfigProducer()];
}
