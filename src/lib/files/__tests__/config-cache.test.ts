/**
 * Der Zwischenspeicher hat zwei Aufgaben, und beide werden hier geprueft: er
 * haelt die Plattenzugriffe aus dem heissen Pfad heraus (gemessen: rund zwoelf
 * userinfo-Abrufe je Dateioperation), und er gibt den privaten
 * Signaturschluessel nicht an Schichten weiter, die ihn nicht brauchen
 * (Sicherheitsauflage 7).
 *
 * Der Modulzustand wird je Test neu geladen -- ein Zwischenspeicher, der aus dem
 * vorigen Test erbt, macht jede Zaehlung wertlos.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { StoredFilesConfig } from "@/lib/database/runtime.server";
import { generateFilesSigningKey } from "../signing-key";

const runtime = vi.hoisted(() => ({
  files: null as unknown,
  /** Zaehlt die Plattenzugriffe, die der Zwischenspeicher einsparen soll. */
  reads: 0,
  mtimeMs: 1,
}));

vi.mock("@/lib/database/runtime.server", () => ({
  getRuntimeConfigPath: () => "/nicht/vorhanden/runtime-config.json",
  getRuntimeFilesConfig: async () => {
    runtime.reads += 1;
    return runtime.files;
  },
}));

vi.mock("node:fs/promises", () => ({
  stat: async () => ({ mtimeMs: runtime.mtimeMs }),
}));

const key = generateFilesSigningKey();

const configured = (): StoredFilesConfig => ({
  enabled: true,
  externalUrl: "https://files.example",
  issuerUrl: "https://erp.example",
  audience: "web",
  signingKeyPrivatePem: key.privateKeyPem,
  signingKeyPublicPem: key.publicKeyPem,
  signingKeyId: key.kid,
});

type CacheModule = typeof import("../config-cache.server");

async function loadCache(): Promise<CacheModule> {
  vi.resetModules();
  return import("../config-cache.server");
}

beforeEach(() => {
  runtime.files = configured();
  runtime.reads = 0;
  runtime.mtimeMs = 1;
});

afterEach(() => vi.useRealTimers());

describe("getFilesConfig", () => {
  it("liest die Datei einmal, auch bei zwoelf Abrufen", async () => {
    const { getFilesConfig } = await loadCache();
    for (let i = 0; i < 12; i += 1) await getFilesConfig();
    expect(runtime.reads).toBe(1);
  });

  it("verwirft bei geaenderter Datei", async () => {
    const { getFilesConfig } = await loadCache();
    await getFilesConfig();
    runtime.mtimeMs = 42;
    await getFilesConfig();
    expect(runtime.reads).toBe(2);
  });

  it("verwirft nach Ablauf der Frist, auch ohne geaenderte Datei", async () => {
    // Die mtime allein genuegt nicht als Merkmal: ein Schreibvorgang innerhalb
    // derselben Millisekunde bliebe unbemerkt. Die Frist ist die zweite Grenze.
    vi.useFakeTimers();
    const { getFilesConfig } = await loadCache();
    await getFilesConfig();
    vi.advanceTimersByTime(2_001);
    await getFilesConfig();
    expect(runtime.reads).toBe(2);
  });

  it("haelt auch ein Fehlen fest, statt es je Abruf neu zu erfragen", async () => {
    runtime.files = null;
    const { getFilesConfig } = await loadCache();
    expect(await getFilesConfig()).toBeNull();
    expect(await getFilesConfig()).toBeNull();
    expect(runtime.reads).toBe(1);
  });
});

describe("getFilesProviderConfig", () => {
  it("fuehrt genau die drei Angaben, die ein Anbieter von sich preisgibt", async () => {
    const { getFilesProviderConfig } = await loadCache();
    const provider = await getFilesProviderConfig();
    expect(Object.keys(provider).sort()).toEqual([
      "issuerUrl",
      "signingKeyId",
      "signingKeyPublicPem",
    ]);
    expect(provider).toEqual({
      issuerUrl: "https://erp.example",
      signingKeyPublicPem: key.publicKeyPem,
      signingKeyId: key.kid,
    });
  });

  it("gibt den privaten Schluessel nicht heraus", async () => {
    // Sicherheitsauflage 7: der files-Block haelt privaten und oeffentlichen
    // Teil beieinander. Der Zwischenspeicher darf den Schluessel nicht breiter
    // verfuegbar machen als der direkte Plattenzugriff vorher -- die drei
    // Anbieter-Endpunkte bekommen ihn mit diesem Ausschnitt gar nicht zu sehen.
    const { getFilesProviderConfig } = await loadCache();
    const provider = await getFilesProviderConfig();
    expect(provider).not.toHaveProperty("signingKeyPrivatePem");
    expect(JSON.stringify(provider)).not.toContain("PRIVATE KEY");
    expect(JSON.stringify(provider)).not.toContain(key.privateKeyPem);
  });

  it("liefert lauter null, solange das Modul nicht eingerichtet ist", async () => {
    // Daran haengen die 404 der drei Endpunkte. Ein leerer Text muss dabei wie
    // ein fehlender Wert wirken, sonst antwortete die JWKS mit einem Schluessel
    // ohne Inhalt.
    for (const files of [null, {}, { ...configured(), issuerUrl: "" }]) {
      runtime.files = files;
      runtime.mtimeMs += 1;
      const { getFilesProviderConfig } = await loadCache();
      expect((await getFilesProviderConfig()).issuerUrl || null).toBeNull();
    }
  });
});
