/**
 * Der eine Zugriff auf den `files`-Block der Laufzeitkonfiguration.
 *
 * `getRuntimeFilesConfig` liest `data/runtime-config.json` bei jedem Aufruf von
 * der Platte. Am laufenden Dienst gemessen ruft oCIS den userinfo-Endpunkt rund
 * zwoelf Mal je Dateioperation ab -- ohne Zwischenspeicher waere jeder dieser
 * Abrufe ein Plattenzugriff. Er ist prozesslokal und verwirft bei geaenderter
 * Datei, nach dem Muster des Einstellungs-Zwischenspeichers in
 * `runtime.server.ts`.
 *
 * Das Modul ist ein Blatt: es kennt nur `runtime.server` und `node:fs`, keine
 * Datenbank-Clients und keine Berechtigungen. Das ist die Voraussetzung dafuer,
 * dass die drei Anbieter-Endpunkte es benutzen koennen -- sie sind bewusst
 * datenbankfrei, weil sie im heissen Pfad jeder Dateioperation liegen, und ein
 * Test haelt das fest.
 *
 * Der `files`-Block traegt den privaten Signaturschluessel neben harmlosen
 * Feldern. Wer nur den oeffentlichen Teil braucht, nimmt deshalb
 * `getFilesProviderConfig` und bekommt den Schluessel gar nicht erst zu sehen
 * (Sicherheitsauflage 7).
 */
import "server-only";

import { stat } from "node:fs/promises";

import {
  getRuntimeConfigPath,
  getRuntimeFilesConfig,
  type StoredFilesConfig,
} from "@/lib/database/runtime.server";

/** Wie beim Einstellungs-Zwischenspeicher: im Dev kurz, damit eine Aenderung ohne Neustart ankommt. */
const CONFIG_CACHE_TTL_MS = process.env.NODE_ENV === "development" ? 10_000 : 2_000;

let configCache: {
  value: StoredFilesConfig | null;
  expiresAtMs: number;
  configMtimeMs: number;
} | null = null;

/** Eine fehlende oder unlesbare Datei ergibt 0 und damit denselben Stand. */
async function configMtimeMs(): Promise<number> {
  try {
    return (await stat(getRuntimeConfigPath())).mtimeMs;
  } catch {
    return 0;
  }
}

/**
 * Der vollstaendige `files`-Block -- **mit** privatem Schluessel.
 *
 * Nur fuer die Stelle, die signiert. Wer ein einzelnes Feld braucht, waehlt es
 * einzeln aus, statt den Block weiterzugeben.
 */
export async function getFilesConfig(): Promise<StoredFilesConfig | null> {
  const now = Date.now();
  const mtimeMs = await configMtimeMs();
  if (configCache && now < configCache.expiresAtMs && configCache.configMtimeMs === mtimeMs) {
    return configCache.value;
  }
  const value = await getRuntimeFilesConfig();
  configCache = { value, expiresAtMs: now + CONFIG_CACHE_TTL_MS, configMtimeMs: mtimeMs };
  return value;
}

/**
 * Was ein OIDC-Anbieter von sich preisgibt: Aussteller, oeffentlicher
 * Schluessel, Schluesselkennung.
 */
export type FilesProviderConfig = {
  issuerUrl: string | null;
  signingKeyPublicPem: string | null;
  signingKeyId: string | null;
};

/**
 * Der Ausschnitt fuer die drei Anbieter-Endpunkte.
 *
 * Sie brauchen keinen privaten Schluessel: Discovery nennt den Aussteller, die
 * JWKS den oeffentlichen Teil, userinfo prueft eine Signatur. Der Ausschnitt ist
 * deshalb enger als das, was ein direkter Plattenzugriff liefern wuerde -- der
 * gab jeder dieser Routen den ganzen Block samt Schluessel in die Hand.
 */
export async function getFilesProviderConfig(): Promise<FilesProviderConfig> {
  const config = await getFilesConfig();
  return {
    issuerUrl: config?.issuerUrl ?? null,
    signingKeyPublicPem: config?.signingKeyPublicPem ?? null,
    signingKeyId: config?.signingKeyId ?? null,
  };
}
