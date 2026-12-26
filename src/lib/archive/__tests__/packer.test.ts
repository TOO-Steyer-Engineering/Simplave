import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ArchivePacker } from "@/lib/archive/packer.server";

let tempDir: string;

beforeEach(async () => {
  tempDir = await mkdtemp(join(tmpdir(), "packer-test-"));
});

afterEach(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

describe("ArchivePacker", () => {
  it("schreibt ein Archiv und liefert Prüfsumme und Größe je Eintrag", async () => {
    const target = join(tempDir, "test.zip");
    const packer = await ArchivePacker.open(target);

    const entry = await packer.addText("hallo.txt", "Inhalt");
    const total = await packer.finalize();

    expect(entry.path).toBe("hallo.txt");
    expect(entry.bytes).toBe(Buffer.byteLength("Inhalt"));
    expect(entry.sha256).toBe(
      createHash("sha256").update("Inhalt").digest("hex"),
    );
    expect(total.bytes).toBeGreaterThan(0);
    expect(total.sha256).toMatch(/^[0-9a-f]{64}$/);

    const fileSize = (await stat(target)).size;
    expect(fileSize).toBe(total.bytes);
  });

  it("nimmt einen Stream entgegen und hasht ihn korrekt", async () => {
    const target = join(tempDir, "stream.zip");
    const packer = await ArchivePacker.open(target);

    const entry = await packer.addStream(
      "daten.bin",
      Readable.from([Buffer.from("abc"), Buffer.from("def")]),
    );
    await packer.finalize();

    expect(entry.bytes).toBe(6);
    expect(entry.sha256).toBe(
      createHash("sha256").update("abcdef").digest("hex"),
    );
  });

  it("legt die Datei mit Rechten 0600 an", async () => {
    const target = join(tempDir, "rechte.zip");
    const packer = await ArchivePacker.open(target);
    await packer.addText("a.txt", "x");
    await packer.finalize();

    const mode = (await stat(target)).mode & 0o777;
    expect(mode).toBe(0o600);
  });

  it("löscht die Datei bei abort()", async () => {
    const target = join(tempDir, "abbruch.zip");
    const packer = await ArchivePacker.open(target);
    await packer.addText("a.txt", "x");
    await packer.abort();

    await expect(readFile(target)).rejects.toThrow();
  });

  it(
    "lässt addStream() fehlschlagen statt zu hängen, wenn der Quell-Stream einen Fehler feuert",
    async () => {
      const target = join(tempDir, "quellfehler.zip");
      const packer = await ArchivePacker.open(target);

      const source = new Readable({
        read() {
          this.destroy(new Error("Quelle kaputt"));
        },
      });

      await expect(packer.addStream("kaputt.bin", source)).rejects.toThrow(
        "Quelle kaputt",
      );

      await packer.abort();
    },
    10_000,
  );

  it(
    "lässt open() fehlschlagen statt zu hängen, wenn das Ziel nicht geschrieben werden kann",
    async () => {
      // Übergeordnetes Verzeichnis existiert bewusst nicht → der WriteStream
      // scheitert mit ENOENT beim Öffnen. open() wartet darauf und lehnt ab,
      // statt einen Packer zurückzugeben, der erst bei addText() scheitert.
      const target = join(tempDir, "kein-verzeichnis", "unmoeglich.zip");

      await expect(ArchivePacker.open(target)).rejects.toThrow();
    },
    10_000,
  );

  it("lehnt ein zweites open() auf denselben Pfad ab, während der erste Lauf noch schreibt, und lässt dessen Datei unversehrt", async () => {
    // Simuliert zwei gleichzeitige Sicherungsläufe, die denselben
    // minutengenauen Dateinamen bilden (siehe A1 im Gesamt-Review): der
    // zweite `open()` darf nicht erfolgreich sein und muss die noch
    // laufende Datei des ersten Laufs unangetastet lassen.
    const target = join(tempDir, "wettlauf.zip");
    const first = await ArchivePacker.open(target);
    await first.addText("a.txt", "erster Lauf");

    await expect(ArchivePacker.open(target)).rejects.toThrow();

    const total = await first.finalize();
    const fileSize = (await stat(target)).size;
    expect(fileSize).toBe(total.bytes);
  });
});
