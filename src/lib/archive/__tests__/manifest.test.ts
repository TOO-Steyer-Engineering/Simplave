import { describe, expect, it } from "vitest";

import {
  buildManifest,
  findMismatchedComponents,
  parseManifest,
} from "@/lib/archive/manifest";
import type { ManifestComponent } from "@/lib/archive/types";

const component: ManifestComponent = {
  component: "database",
  path: "database.dump",
  sha256: "abc123",
  bytes: 42,
  status: "done",
  message: null,
};

describe("manifest", () => {
  it("baut ein Manifest mit Version und Zeitstempel", () => {
    const m = buildManifest({
      createdAt: new Date("2026-07-26T10:00:00Z"),
      trigger: "manual",
      appVersion: "1.2.3",
      postgresVersion: "15.8",
      components: [component],
    });

    expect(m.manifest_version).toBe("1.0.0");
    expect(m.created_at).toBe("2026-07-26T10:00:00.000Z");
    expect(m.trigger).toBe("manual");
    expect(m.components).toHaveLength(1);
  });

  it("liest ein geschriebenes Manifest wieder ein", () => {
    const m = buildManifest({
      createdAt: new Date("2026-07-26T10:00:00Z"),
      trigger: "scheduled",
      appVersion: "1.2.3",
      postgresVersion: null,
      components: [component],
    });

    expect(parseManifest(JSON.stringify(m))).toEqual(m);
  });

  it("weist eine unbekannte Manifest-Version zurück", () => {
    const raw = JSON.stringify({ manifest_version: "9.9.9", components: [] });
    expect(() => parseManifest(raw)).toThrow(/Manifest-Version/);
  });

  it("weist unlesbaren Inhalt zurück", () => {
    expect(() => parseManifest("kein json")).toThrow(/lesbar/);
  });

  it("erkennt eine abweichende Prüfsumme", () => {
    const m = buildManifest({
      createdAt: new Date("2026-07-26T10:00:00Z"),
      trigger: "manual",
      appVersion: "1.2.3",
      postgresVersion: null,
      components: [component],
    });

    expect(findMismatchedComponents(m, { "database.dump": "abc123" })).toEqual([]);
    expect(findMismatchedComponents(m, { "database.dump": "manipuliert" })).toEqual([
      "database.dump",
    ]);
  });

  it("meldet einen fehlenden Eintrag als Abweichung", () => {
    const m = buildManifest({
      createdAt: new Date("2026-07-26T10:00:00Z"),
      trigger: "manual",
      appVersion: "1.2.3",
      postgresVersion: null,
      components: [component],
    });

    expect(findMismatchedComponents(m, {})).toEqual(["database.dump"]);
  });

  it("ignoriert übersprungene Komponenten bei der Prüfung", () => {
    const m = buildManifest({
      createdAt: new Date("2026-07-26T10:00:00Z"),
      trigger: "manual",
      appVersion: "1.2.3",
      postgresVersion: null,
      components: [
        { component: "files", path: null, sha256: null, bytes: null, status: "skipped", message: "kein Storage-Container" },
      ],
    });

    expect(findMismatchedComponents(m, {})).toEqual([]);
  });
});
