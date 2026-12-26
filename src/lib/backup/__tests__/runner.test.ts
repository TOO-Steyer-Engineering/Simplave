import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ArchivePacker } from "@/lib/archive/packer.server";
import type { BackupProducer, ProducerResult } from "@/lib/backup/producers/types";
import { buildBackupFileName, runBackup, type BackupJobStore } from "@/lib/backup/runner.server";
import type { BackupTarget, StoredBackup } from "@/lib/backup/targets/types";

let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "runner-test-"));
});

afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

function fakeStore() {
  const entries: ProducerResult[] = [];
  const state = { status: "none" as string, error: null as string | null, done: null as unknown };
  const store: BackupJobStore = {
    async createJob() {
      state.status = "pending";
      return "job-1";
    },
    async markRunning() {
      state.status = "running";
    },
    async addItem(_jobId, item) {
      entries.push(item);
    },
    async markCompleted(_jobId, data) {
      state.status = "completed";
      state.done = data;
    },
    async markFailed(_jobId, message) {
      state.status = "failed";
      state.error = message;
    },
  };
  return { store, entries, state };
}

function fakeTarget(overrides: Partial<BackupTarget> = {}): BackupTarget {
  const stored: StoredBackup[] = [];
  return {
    kind: "local",
    async preflight() {
      return { ok: true };
    },
    resolvePath(fileName) {
      return join(directory, fileName);
    },
    async list() {
      return stored;
    },
    async remove() {},
    async openRead() {
      throw new Error("nicht benötigt");
    },
    ...overrides,
  };
}

function fakeProducer(
  component: "database" | "files" | "config",
  behavior: "ok" | "skip" | "throw" = "ok",
): BackupProducer {
  return {
    component,
    async preflight() {
      return { ok: true };
    },
    async produce(ctx) {
      if (behavior === "throw") throw new Error(`${component} kaputt`);
      if (behavior === "skip") {
        return { component, status: "skipped", path: null, sha256: null, bytes: null, message: "übersprungen" };
      }
      const entry = await ctx.packer.addText(`${component}.txt`, component);
      return { component, status: "done", path: entry.path, sha256: entry.sha256, bytes: entry.bytes, message: null };
    },
  };
}

function basisDeps(overrides: Partial<Parameters<typeof runBackup>[0]> = {}) {
  const { store, entries, state } = fakeStore();
  return {
    deps: {
      producers: [fakeProducer("database"), fakeProducer("config")],
      target: fakeTarget(),
      store,
      trigger: "manual" as const,
      requestedBy: "user-1",
      now: () => new Date("2026-07-26T03:00:00Z"),
      appVersion: "1.0.0",
      readPostgresVersion: async () => "15.8",
      openPacker: (path: string) => ArchivePacker.open(path),
      retention: { keepCount: 0, keepDays: 0 },
      ...overrides,
    },
    entries,
    state,
  };
}

describe("buildBackupFileName", () => {
  it("erzeugt einen sortierbaren Namen", () => {
    expect(buildBackupFileName(new Date(2026, 6, 26, 3, 5))).toBe("backup-2026-07-26-0305.zip");
  });
});

describe("runBackup", () => {
  it("erzeugt ein Archiv und meldet Erfolg", async () => {
    const { deps, entries, state } = basisDeps();
    const result = await runBackup(deps);

    expect(result.ok).toBe(true);
    expect(state.status).toBe("completed");
    expect(entries.map((e) => e.component)).toEqual(["database", "config"]);
    expect(await readdir(directory)).toHaveLength(1);
  });

  it("hält übersprungene Bestandteile fest und gilt trotzdem als erfolgreich", async () => {
    const { deps, entries, state } = basisDeps({
      producers: [fakeProducer("database"), fakeProducer("files", "skip")],
    });

    const result = await runBackup(deps);

    expect(result.ok).toBe(true);
    expect(state.status).toBe("completed");
    expect(entries.find((e) => e.component === "files")?.status).toBe("skipped");
  });

  it("löscht das Teilarchiv, wenn ein Erzeuger fehlschlägt", async () => {
    const { deps, state } = basisDeps({
      producers: [fakeProducer("database"), fakeProducer("files", "throw")],
    });

    const result = await runBackup(deps);

    expect(result.ok).toBe(false);
    expect(state.status).toBe("failed");
    expect(state.error).toMatch(/files kaputt/);
    expect(await readdir(directory)).toEqual([]);
  });

  it("erzeugt kein Artefakt, wenn die Ziel-Vorprüfung fehlschlägt", async () => {
    const { deps, state } = basisDeps({
      target: fakeTarget({
        async preflight() {
          return { ok: false, message: "Kein Schreibrecht" };
        },
      }),
    });

    const result = await runBackup(deps);

    expect(result.ok).toBe(false);
    expect(result.message).toBe("Kein Schreibrecht");
    expect(state.status).toBe("failed");
    expect(await readdir(directory)).toEqual([]);
  });

  it("erzeugt kein Artefakt, wenn ein Erzeuger die Vorprüfung nicht besteht", async () => {
    const broken: BackupProducer = {
      component: "database",
      async preflight() {
        return { ok: false, message: "Container nicht erreichbar" };
      },
      async produce() {
        throw new Error("darf nicht aufgerufen werden");
      },
    };
    const { deps, state } = basisDeps({ producers: [broken] });

    const result = await runBackup(deps);

    expect(result.ok).toBe(false);
    expect(result.message).toBe("Container nicht erreichbar");
    expect(state.status).toBe("failed");
    expect(await readdir(directory)).toEqual([]);
  });

  it("wendet die Aufbewahrung nach erfolgreichem Lauf an", async () => {
    const removed: string[] = [];
    const existing: StoredBackup[] = [
      { fileName: "backup-2026-07-20-0300.zip", bytes: 10, createdAt: new Date("2026-07-20T03:00:00Z") },
      { fileName: "backup-2026-07-19-0300.zip", bytes: 10, createdAt: new Date("2026-07-19T03:00:00Z") },
      { fileName: "backup-2026-07-18-0300.zip", bytes: 10, createdAt: new Date("2026-07-18T03:00:00Z") },
    ];
    const { deps } = basisDeps({
      retention: { keepCount: 2, keepDays: 0 },
      target: fakeTarget({
        async list() {
          return existing;
        },
        async remove(fileName: string) {
          removed.push(fileName);
        },
      }),
    });

    await runBackup(deps);

    expect(removed).toEqual(["backup-2026-07-18-0300.zip"]);
  });

  it("wirft nicht und meldet Fehlschlag, wenn das Öffnen des Packers scheitert", async () => {
    const { deps, state } = basisDeps({
      openPacker: async () => {
        throw new Error("Festplatte voll");
      },
    });

    const result = await runBackup(deps);

    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/Festplatte voll/);
    expect(state.status).toBe("failed");
    expect(await readdir(directory)).toEqual([]);
  });

  it("behält den ursprünglichen Fehler, wenn zusätzlich der Abbruch des Packers scheitert", async () => {
    const brokenPacker = {
      async addText(path: string, content: string) {
        return { path, sha256: "deadbeef", bytes: content.length };
      },
      async addStream() {
        throw new Error("nicht benötigt");
      },
      async finalize() {
        throw new Error("darf nicht aufgerufen werden");
      },
      async abort() {
        throw new Error("Abbruch fehlgeschlagen");
      },
    } as unknown as ArchivePacker;

    const { deps, state } = basisDeps({
      producers: [fakeProducer("database"), fakeProducer("files", "throw")],
      openPacker: async () => brokenPacker,
    });

    const result = await runBackup(deps);

    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/files kaputt/);
    expect(state.status).toBe("failed");
    expect(state.error).toMatch(/files kaputt/);
  });

  it("meldet weiterhin Erfolg, wenn der Verlaufseintrag nicht abgeschlossen werden kann", async () => {
    const { store } = fakeStore();
    const failingStore: BackupJobStore = {
      ...store,
      async markCompleted() {
        throw new Error("Datenbank nicht erreichbar");
      },
    };
    const { deps } = basisDeps({ store: failingStore });

    const result = await runBackup(deps);

    expect(result.ok).toBe(true);
    expect(result.message).toMatch(/Verlaufseintrag/);
    expect(await readdir(directory)).toHaveLength(1);
  });

  it("löscht die übrigen fälligen Stände, auch wenn das Entfernen eines Standes fehlschlägt", async () => {
    const removed: string[] = [];
    const existing: StoredBackup[] = [
      { fileName: "backup-2026-07-20-0300.zip", bytes: 10, createdAt: new Date("2026-07-20T03:00:00Z") },
      { fileName: "backup-2026-07-19-0300.zip", bytes: 10, createdAt: new Date("2026-07-19T03:00:00Z") },
      { fileName: "backup-2026-07-18-0300.zip", bytes: 10, createdAt: new Date("2026-07-18T03:00:00Z") },
      { fileName: "backup-2026-07-17-0300.zip", bytes: 10, createdAt: new Date("2026-07-17T03:00:00Z") },
    ];
    const { deps } = basisDeps({
      retention: { keepCount: 1, keepDays: 0 },
      target: fakeTarget({
        async list() {
          return existing;
        },
        async remove(fileName: string) {
          if (fileName === "backup-2026-07-19-0300.zip") {
            throw new Error("Datei gesperrt");
          }
          removed.push(fileName);
        },
      }),
    });

    await runBackup(deps);

    expect(removed).toEqual(["backup-2026-07-18-0300.zip", "backup-2026-07-17-0300.zip"]);
  });

  it("wirft nicht und meldet Fehlschlag ohne Job-Kennung, wenn das Anlegen des Jobs scheitert", async () => {
    const throwingStore: BackupJobStore = {
      async createJob() {
        throw new Error("Datenbank nicht erreichbar");
      },
      async markRunning() {},
      async addItem() {},
      async markCompleted() {},
      async markFailed() {},
    };
    const { deps } = basisDeps({ store: throwingStore });

    const result = await runBackup(deps);

    expect(result.ok).toBe(false);
    expect(result.jobId).toBeNull();
    expect(result.message).toMatch(/Datenbank nicht erreichbar/);
    expect(await readdir(directory)).toEqual([]);
  });

  it("wirft nicht und meldet Fehlschlag, wenn die Ziel-Vorprüfung selbst wirft", async () => {
    const { deps, state } = basisDeps({
      target: fakeTarget({
        async preflight() {
          throw new Error("Dateisystem nicht erreichbar");
        },
      }),
    });

    const result = await runBackup(deps);

    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/Dateisystem nicht erreichbar/);
    expect(state.status).toBe("failed");
    expect(await readdir(directory)).toEqual([]);
  });
});
