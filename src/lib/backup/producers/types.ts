import type { ArchivePacker } from "@/lib/archive/packer.server";
import type { ComponentStatus } from "@/lib/archive/types";

export type PreflightResult = { ok: true } | { ok: false; message: string };

export type ProducerContext = {
  packer: ArchivePacker;
};

export type ProducerResult = {
  component: "database" | "files" | "config";
  status: Exclude<ComponentStatus, "error">;
  path: string | null;
  sha256: string | null;
  bytes: number | null;
  message: string | null;
};

export type BackupProducer = {
  component: "database" | "files" | "config";
  /** Prüft die Voraussetzungen, BEVOR ein Artefakt entsteht. */
  preflight(): Promise<PreflightResult>;
  /** Schreibt das Artefakt in den Packer. Wirft bei Fehlern. */
  produce(ctx: ProducerContext): Promise<ProducerResult>;
};
