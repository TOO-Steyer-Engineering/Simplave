import { createHash, type Hash } from "node:crypto";
import { createWriteStream, type WriteStream } from "node:fs";
import { rm } from "node:fs/promises";
import { Transform, type Readable } from "node:stream";
import archiver from "archiver";

import type { ArchiveEntry } from "./types";

/** Zählt Bytes und bildet SHA256, ohne den Gegendruck des Streams zu brechen. */
class HashingTransform extends Transform {
  private readonly hash: Hash = createHash("sha256");
  public bytes = 0;

  _transform(chunk: Buffer, _encoding: BufferEncoding, callback: (e?: Error | null, d?: Buffer) => void) {
    this.hash.update(chunk);
    this.bytes += chunk.length;
    callback(null, chunk);
  }

  digest(): string {
    return this.hash.digest("hex");
  }
}

/**
 * Schreibt ein ZIP-Archiv streamend auf die Platte.
 *
 * Bewusst KEIN Sammeln des Inhalts im Arbeitsspeicher: Ein Vollbackup mit
 * Belegen erreicht mehrere Gigabyte.
 */
export class ArchivePacker {
  /** Erster Fehler von `output`/`archive`; lässt jeden wartenden Eintrag fehlschlagen. */
  private fatalError: Error | null = null;
  private readonly pendingRejectors = new Set<(error: Error) => void>();

  private constructor(
    private readonly zipPath: string,
    private readonly archive: archiver.Archiver,
    private readonly totalHash: HashingTransform,
    private readonly output: WriteStream,
    private readonly done: Promise<void>,
  ) {}

  static async open(zipPath: string): Promise<ArchivePacker> {
    // `wx`: legt die Datei exklusiv neu an und scheitert mit EEXIST, wenn sie
    // bereits existiert — statt sie stillschweigend abzuschneiden (Standard
    // von `createWriteStream`). Zwei gleichzeitige Läufe können sonst
    // denselben minutengenauen Dateinamen bilden und unabhängig in dieselbe
    // Datei schreiben, ohne dass einer der beiden das bemerkt.
    const output = createWriteStream(zipPath, { flags: "wx", mode: 0o600 });

    // Wartet, bis die Datei tatsächlich exklusiv angelegt wurde, BEVOR ein
    // Packer-Objekt entsteht. Existiert der Pfad bereits, scheitert dieses
    // `open()` mit EEXIST — der Aufrufer erhält keinen Packer, der erst
    // später beim Schreiben scheitert (und der dann `abort()` fälschlich auf
    // die bereits vorhandene Datei des anderen Laufs anwenden könnte).
    await new Promise<void>((resolve, reject) => {
      const onOpen = () => {
        output.off("error", onError);
        resolve();
      };
      const onError = (error: Error) => {
        output.off("open", onOpen);
        reject(error);
      };
      output.once("open", onOpen);
      output.once("error", onError);
    });

    const archive = archiver("zip", { zlib: { level: 6 } });
    const totalHash = new HashingTransform();

    // Wird im Promise-Executor referenziert, bevor die Zuweisung unten erfolgt.
    let packer: ArchivePacker;

    const done = new Promise<void>((resolve, reject) => {
      // Ein Fehler von `output` oder `archive` darf keinen `addStream`/`addText`-Aufruf
      // hängen lassen: er wird hier an alle gerade wartenden Einträge weitergereicht.
      const onFatalError = (error: Error) => {
        packer.fatalError = error;
        for (const rejector of packer.pendingRejectors) {
          rejector(error);
        }
        packer.pendingRejectors.clear();
        reject(error);
      };
      output.on("close", resolve);
      output.on("error", onFatalError);
      archive.on("error", onFatalError);
    });
    // Verhindert eine unhandled rejection, solange `finalize()` das Ergebnis
    // noch nicht awaitet — der eigentliche Fehler bleibt für spätere Awaiter erhalten.
    done.catch(() => {});

    packer = new ArchivePacker(zipPath, archive, totalHash, output, done);

    archive.pipe(totalHash).pipe(output);

    return packer;
  }

  /** Registriert eine Eintrags-Promise, damit ein Fatal-Error sie mit-rejectet. */
  private registerPending(reject: (error: Error) => void): () => void {
    this.pendingRejectors.add(reject);
    return () => this.pendingRejectors.delete(reject);
  }

  async addStream(path: string, source: Readable): Promise<ArchiveEntry> {
    if (this.fatalError) throw this.fatalError;

    const hasher = new HashingTransform();

    const entryWritten = new Promise<void>((resolve, reject) => {
      const unregister = this.registerPending(reject);
      const onEntry = (entry: archiver.EntryData) => {
        if (entry.name !== path) return;
        this.archive.off("entry", onEntry);
        unregister();
        resolve();
      };
      const onSourceError = (error: Error) => {
        this.archive.off("entry", onEntry);
        unregister();
        reject(error);
      };
      this.archive.on("entry", onEntry);
      source.on("error", onSourceError);
      hasher.on("error", onSourceError);
    });

    this.archive.append(source.pipe(hasher), { name: path });
    await entryWritten;

    return { path, sha256: hasher.digest(), bytes: hasher.bytes };
  }

  async addText(path: string, content: string): Promise<ArchiveEntry> {
    if (this.fatalError) throw this.fatalError;

    const buffer = Buffer.from(content, "utf8");
    const entryWritten = new Promise<void>((resolve, reject) => {
      const unregister = this.registerPending(reject);
      const onEntry = (entry: archiver.EntryData) => {
        if (entry.name !== path) return;
        this.archive.off("entry", onEntry);
        unregister();
        resolve();
      };
      this.archive.on("entry", onEntry);
    });

    this.archive.append(buffer, { name: path });
    await entryWritten;

    return {
      path,
      sha256: createHash("sha256").update(buffer).digest("hex"),
      bytes: buffer.length,
    };
  }

  async finalize(): Promise<{ bytes: number; sha256: string }> {
    await this.archive.finalize();
    await this.done;
    return { bytes: this.totalHash.bytes, sha256: this.totalHash.digest() };
  }

  /** Bricht ab und entfernt das unvollständige Archiv. */
  async abort(): Promise<void> {
    this.archive.abort();
    this.output.destroy();
    await rm(this.zipPath, { force: true });
  }
}
