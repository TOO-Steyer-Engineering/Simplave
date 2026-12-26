import type { Readable } from "node:stream";

import type { PreflightResult } from "../producers/types";

export type StoredBackup = {
  fileName: string;
  bytes: number;
  createdAt: Date;
};

export type BackupTarget = {
  kind: "local";
  /** Prüft Erreichbarkeit, Schreibrecht und freien Platz. */
  preflight(estimatedBytes: number): Promise<PreflightResult>;
  /** Absoluter Pfad, unter dem der Packer schreiben darf. */
  resolvePath(fileName: string): string;
  list(): Promise<StoredBackup[]>;
  remove(fileName: string): Promise<void>;
  openRead(fileName: string): Promise<Readable>;
};
