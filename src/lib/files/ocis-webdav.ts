/**
 * WebDAV-Client: Auflisten, Herunterladen, Ordner, Verschieben, Loeschen.
 *
 * Metadaten kaemen grundsaetzlich auch ueber LibreGraph, aber PROPFIND ist der
 * Weg, den oCIS fuer Verzeichnisinhalte sicher unterstuetzt. Das kostet einen
 * XML-Parser -- dafuer keine Wette auf eine Graph-Teilmenge.
 *
 * Zwei Zusagen dieses Moduls, beide aus der Messung am laufenden Dienst:
 *
 * 1. **Es wird nichts prozentdekodiert.** Im `href` stehen `$` und `!`
 *    unkodiert, der Praefix wird also aus der rohen Kennung gebildet. Der
 *    Anzeigename kommt aus `oc:name`, nicht aus dem `href` -- damit entsteht
 *    ein Pfad, aus dem `webdavUrl` wieder dieselbe Adresse baut.
 * 2. **Nichts aus einer oCIS-Antwort wird zum Pfad, ohne geprueft zu sein.**
 *    Namen laufen durch `joinRelativePath`, Pfade durch `normalizeRelativePath`
 *    (Sicherheitsauflage 3). Zurueck geht nur der Pfad, nie eine Adresse
 *    (Sicherheitsauflage 1).
 */
import { XMLParser, XMLValidator } from "fast-xml-parser";

import { filesErrorCodeForStatus } from "./error-messages";
import { OcisRequestError } from "./ocis-graph";
import {
  FilesPathError,
  joinRelativePath,
  normalizeRelativePath,
  webdavUrl,
} from "./ocis-paths";

export type FilesEntry = {
  name: string;
  path: string;
  isFolder: boolean;
  sizeBytes: number;
  modifiedAt: string | null;
  itemId: string | null;
  /** Aus `oc:share-types`: nur echte Freigaben, nicht der eigene Space. */
  shared: boolean;
  /**
   * Nur Ordner: direkte Kinder, soweit die PROPFIND-Antwort Enkel mitliefert.
   * oCIS/SabreDAV erlaubt nur Depth 0 und 1 -- ohne Enkel bleibt die Zahl 0.
   * Fehlt bei Dateien.
   */
  childCount?: number;
};

/** Wie im Graph-Client: 0 heisst "es kam nichts zurueck, das ein Status waere". */
const NO_STATUS = 0;

const parser = new XMLParser({
  removeNSPrefix: true,
  ignoreAttributes: true,
  // Beide Schalter verhindern, dass der Parser Namen verfaelscht: mit den
  // Vorgabewerten liest er `<oc:name>1e5</oc:name>` als Zahl 100000 und
  // schneidet Leerzeichen an den Raendern ab. Danach zeigt der Pfad auf eine
  // andere Datei -- oder auf keine.
  parseTagValue: false,
  trimValues: false,
});

type XmlNode = Record<string, unknown>;

function isRecord(value: unknown): value is XmlNode {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Ein Element kann einmal oder mehrfach vorkommen -- oder gar nicht. */
function asArray(value: unknown): XmlNode[] {
  if (Array.isArray(value)) return value.filter(isRecord);
  return isRecord(value) ? [value] : [];
}

function textOf(node: XmlNode, key: string): string | null {
  const value = node[key];
  return typeof value === "string" && value !== "" ? value : null;
}

/**
 * Liest die Antworten aus einem `d:multistatus`.
 *
 * Der Parser meldet fehlerhaftes XML nicht, er liefert das Bruchstueck --
 * deshalb laeuft die Pruefung auf Wohlgeformtheit vorweg. Ein abgeschnittener
 * Koerper, ein Fehlerdokument oder die HTML-Seite eines Reverse-Proxy ergaeben
 * sonst eine leere Dateiliste, und niemand saehe den Unterschied zu einem
 * leeren Ordner.
 */
function multistatusResponses(xml: string): XmlNode[] {
  if (XMLValidator.validate(xml) !== true) {
    throw new OcisRequestError(NO_STATUS, "ocis_unavailable");
  }
  let parsed: unknown;
  try {
    parsed = parser.parse(xml);
  } catch {
    throw new OcisRequestError(NO_STATUS, "ocis_unavailable");
  }
  if (!isRecord(parsed) || !("multistatus" in parsed)) {
    throw new OcisRequestError(NO_STATUS, "ocis_unavailable");
  }
  // Eine Auflistung ohne jeden Eintrag kommt als leerer Text an, nicht als
  // Objekt.
  return isRecord(parsed.multistatus) ? asArray(parsed.multistatus.response) : [];
}

const OK_STATUS = /^HTTP\/\d+(?:\.\d+)?\s+200(?:\s|$)/u;

/**
 * Gemessen: jede Antwort traegt zwei `d:propstat`-Bloecke -- einen mit Status
 * 200 und den echten Werten, einen mit 404 fuer die nicht gesetzten
 * Medien-Eigenschaften. Ausgewertet wird der Block mit 200, die uebrigen
 * werden verworfen.
 *
 * Entscheidend ist der Status und nicht die Position: WebDAV sichert die
 * Reihenfolge der Bloecke nicht zu. Wer den ersten nimmt, liest bei umgekehrter
 * Reihenfolge stillschweigend leere Werte; wer alle zusammenwirft, schreibt die
 * leeren ueber die echten.
 */
function successProp(response: XmlNode): XmlNode | null {
  for (const propstat of asArray(response.propstat)) {
    const status = textOf(propstat, "status");
    if (status === null || !OK_STATUS.test(status.trim())) continue;
    if (isRecord(propstat.prop)) return propstat.prop;
  }
  return null;
}

/**
 * Ordner tragen `<d:resourcetype><d:collection/></d:resourcetype>`, Dateien ein
 * leeres `<d:resourcetype></d:resourcetype>` -- kein fehlendes Element. Am
 * Vorhandensein des Elements laesst sich also nichts unterscheiden.
 */
function isCollection(value: unknown): boolean {
  return isRecord(value) && "collection" in value;
}

/**
 * Nur Dateien haben `d:getcontentlength`; Ordner tragen stattdessen `oc:size`,
 * und zwar die Summe ihres Inhalts. Diese Summe ist deshalb auch kein Merkmal
 * fuer einen leeren Ordner.
 */
function byteCount(prop: XmlNode, isFolder: boolean): number {
  const raw = textOf(prop, isFolder ? "size" : "getcontentlength");
  if (raw === null) return 0;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function instantOf(raw: string | null): string | null {
  if (raw === null) return null;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/**
 * oCIS setzt `oc:share-types` nur, wenn das Element an andere vergeben ist.
 * Ein leeres Element oder ein 404-Block heisst: nicht geteilt.
 */
function hasShareTypes(prop: XmlNode): boolean {
  const raw = prop["share-types"];
  if (raw === undefined || raw === null || raw === "") return false;
  if (typeof raw === "string") return raw.trim() !== "";
  if (Array.isArray(raw)) return raw.length > 0;
  if (!isRecord(raw)) return false;
  const types = raw["share-type"];
  if (types === undefined || types === null || types === "") return false;
  if (Array.isArray(types)) return types.some((value) => String(value).trim() !== "");
  return String(types).trim() !== "";
}

/**
 * Wertet eine PROPFIND-Antwort zum Inhalt eines Ordners aus.
 * Enkel in der Antwort zaehlen die Kindzahl eines Ordners. Gefragt wird nur
 * Depth 1: RFC 4918 und oCIS/SabreDAV lassen 2 und infinity nicht zu
 * (400 Invalid Depth header) -- das wuerde die ganze Liste als
 * `ocis_unavailable` kippen.
 *
 * Dass gar kein Eintrag unter dem Praefix liegt, ist ein Fehler und keine leere
 * Liste -- sonst faellt genau dieser Fehler nicht auf. Herausgefiltert wird der
 * Eintrag des angefragten Ordners selbst: er ist Teil der Antwort und traegt bei
 * einem Space-Wurzelverzeichnis den Space-Namen.
 *
 * `onSkippedEntries` meldet, wie viele Eintraege die Pfadpruefung abgewiesen hat
 * -- aufgerufen nur, wenn es welche gab. Das Ueberspringen bleibt (siehe unten),
 * aber es darf nicht unbemerkt bleiben: wer eine vorhandene Datei im Explorer
 * nicht findet, hat sonst ein Problem ohne jeden Anhaltspunkt. Was mit der Zahl
 * geschieht, entscheidet die Leseroute -- in den Antwortvertrag gehoert sie
 * nicht (Spec, "Dateioperationen").
 */
export function parsePropfind(
  xml: string,
  driveId: string,
  requestedPath: string,
  onSkippedEntries?: (count: number) => void,
): FilesEntry[] {
  const requested = normalizeRelativePath(requestedPath);
  const responses = multistatusResponses(xml);
  const prefix = `/dav/spaces/${driveId}/`;
  const childDepth = requested === "" ? 1 : requested.split("/").length + 1;

  const entries: FilesEntry[] = [];
  const childCounts = new Map<string, number>();
  let underPrefix = 0;
  let skipped = 0;
  for (const response of responses) {
    const href = textOf(response, "href");
    if (href === null || !href.startsWith(prefix)) continue;
    underPrefix += 1;

    // Ordner-href endet auf "/", Datei-href nicht. Die Restform dient der Ebene:
    // der angefragte Ordner selbst faellt heraus, direkte Kinder werden Eintraege,
    // Enkel zaehlen nur fuer childCount.
    const tail = href.slice(prefix.length).replace(/\/+$/u, "");
    if (tail === "") continue;
    const depth = tail.split("/").length;

    const prop = successProp(response);
    if (prop === null) continue;
    const name = textOf(prop, "name") ?? textOf(prop, "displayname");
    if (name === null) continue;

    if (depth === childDepth + 1) {
      const parentPath = tail.split("/").slice(0, childDepth).join("/");
      childCounts.set(parentPath, (childCounts.get(parentPath) ?? 0) + 1);
      continue;
    }
    if (depth !== childDepth) continue;

    // Ein Name, den die Pfadpruefung abweist, kostet seinen Eintrag und nicht
    // die Liste. Solche Namen entstehen ausserhalb dieser Anwendung -- ein
    // anderer Client, eine Migration, der Desktop-Client -- und ein einziger
    // davon liesse sonst den ganzen Ordner unauflistbar werden. Die Pruefung
    // selbst bleibt streng: sie ist die Sicherheitsgrenze.
    let path: string;
    try {
      path = joinRelativePath(requested, name);
    } catch (error) {
      if (error instanceof FilesPathError) {
        skipped += 1;
        continue;
      }
      throw error;
    }

    const isFolder = isCollection(prop.resourcetype);
    entries.push({
      name,
      path,
      isFolder,
      sizeBytes: byteCount(prop, isFolder),
      modifiedAt: instantOf(textOf(prop, "getlastmodified")),
      itemId: textOf(prop, "fileid"),
      shared: hasShareTypes(prop),
      ...(isFolder ? { childCount: 0 } : {}),
    });
  }

  for (const entry of entries) {
    if (!entry.isFolder) continue;
    entry.childCount = childCounts.get(entry.path) ?? 0;
  }

  if (responses.length > 0 && underPrefix === 0) {
    throw new OcisRequestError(NO_STATUS, "ocis_unavailable");
  }
  if (skipped > 0) onSkippedEntries?.(skipped);
  return entries;
}

/**
 * Abgefragt wird genau, was ausgewertet wird -- und `d:displayname` als
 * Ausweichname: mit einer Eigenschaftsliste antwortet der Dienst nur auf das
 * Verlangte, ein nicht abgefragter Ausweichname waere also keiner.
 */
const PROPFIND_BODY = `<?xml version="1.0"?>
<d:propfind xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns">
  <d:prop>
    <d:resourcetype/><d:getcontentlength/><d:getlastmodified/><d:displayname/>
    <oc:fileid/><oc:name/><oc:size/><oc:share-types/>
  </d:prop>
</d:propfind>`;

/**
 * Die Abbildung der Status liegt in `error-messages.ts` und wird mit dem
 * Zusammenhang `"webdav"` aufgerufen. Er entscheidet ueber 405: WebDAV meldet
 * damit `MKCOL` auf einen vorhandenen Ordner, was zusammen mit 409 (kein
 * Elternordner) und 412 (belegtes Ziel bei `MOVE`) fuer die Oberflaeche
 * dreimal derselbe Konflikt ist.
 */
const codeForStatus = (status: number) => filesErrorCodeForStatus(status, "webdav");

/**
 * Stellt die Anfrage und macht aus einem Fehlschlag einen `OcisRequestError`.
 *
 * Der geworfene Fehler traegt weder den Antwortkoerper noch den Grund weiter
 * (Sicherheitsauflage 6): `fetch` haengt an seinen Fehlern die Anfrage samt
 * Kopfzeilen an, und darin steht das Bearer-Token.
 */
async function dav(
  base: string,
  token: string,
  driveId: string,
  path: string,
  init: { method: string; headers?: Record<string, string>; body?: string | Uint8Array },
): Promise<Response> {
  const url = webdavUrl(base, driveId, path);
  let response: Response;
  try {
    response = await fetch(url, {
      method: init.method,
      headers: { Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
      ...(init.body === undefined ? {} : { body: init.body as BodyInit }),
    });
  } catch {
    throw new OcisRequestError(NO_STATUS, "ocis_unavailable");
  }
  // 207 Multi-Status liegt im Erfolgsbereich und ist damit mit abgedeckt.
  if (response.ok) return response;
  throw new OcisRequestError(response.status, codeForStatus(response.status));
}

/**
 * Die Wurzel des Space ist kein Eintrag. Sie anzulegen, herunterzuladen, zu
 * verschieben oder zu loeschen sind vier Wege, den Space selbst anzufassen --
 * der leere Pfad ist deshalb nur beim Auflisten gueltig (Sicherheitsauflage 5).
 */
function requireEntryPath(path: string): string {
  const relative = normalizeRelativePath(path);
  if (relative === "") throw new FilesPathError("invalid_path");
  return relative;
}

export async function listFolder(
  base: string,
  token: string,
  driveId: string,
  path: string,
  onSkippedEntries?: (count: number) => void,
): Promise<FilesEntry[]> {
  const response = await dav(base, token, driveId, path, {
    method: "PROPFIND",
    headers: { Depth: "1", "Content-Type": "application/xml" },
    body: PROPFIND_BODY,
  });
  let body: string;
  try {
    body = await response.text();
  } catch {
    throw new OcisRequestError(response.status, "ocis_unavailable");
  }
  return parsePropfind(body, driveId, path, onSkippedEntries);
}

/**
 * Gibt die Antwort ungepuffert zurueck, damit die Route sie streamen kann.
 *
 * Die Route baut ihre Kopfzeilen selbst und reicht diese Antwort nicht weiter:
 * sie kennt die Adresse, unter der sie entstanden ist (Sicherheitsauflage 1).
 */
export async function downloadFile(
  base: string,
  token: string,
  driveId: string,
  path: string,
): Promise<Response> {
  return dav(base, token, driveId, requireEntryPath(path), { method: "GET" });
}

export async function createFolder(
  base: string,
  token: string,
  driveId: string,
  path: string,
): Promise<void> {
  await dav(base, token, driveId, requireEntryPath(path), { method: "MKCOL" });
}

export async function moveEntry(
  base: string,
  token: string,
  driveId: string,
  fromPath: string,
  toPath: string,
): Promise<void> {
  const from = requireEntryPath(fromPath);
  const to = requireEntryPath(toPath);
  // Ein Ordner darf nicht in sich selbst wandern -- das Ziel verschwindet mit
  // der Quelle. Verglichen wird auf Segmentgrenze, weil "Projekte/a" nach
  // "Projekte/ab" eine Umbenennung ist und erlaubt bleiben muss.
  if (to === from || to.startsWith(`${from}/`)) throw new FilesPathError("invalid_path");

  await dav(base, token, driveId, from, {
    method: "MOVE",
    // Overwrite: F -- ein vorhandenes Ziel ergibt 412 und damit "conflict",
    // statt die fremde Datei stillschweigend zu ersetzen.
    headers: { Destination: webdavUrl(base, driveId, to), Overwrite: "F" },
  });
}

export async function deleteEntry(
  base: string,
  token: string,
  driveId: string,
  path: string,
): Promise<void> {
  await dav(base, token, driveId, requireEntryPath(path), { method: "DELETE" });
}

export async function putFile(
  base: string,
  token: string,
  driveId: string,
  path: string,
  body: Uint8Array,
  contentType: string,
): Promise<void> {
  await dav(base, token, driveId, requireEntryPath(path), {
    method: "PUT",
    headers: { "Content-Type": contentType === "" ? "application/octet-stream" : contentType },
    body,
  });
}
