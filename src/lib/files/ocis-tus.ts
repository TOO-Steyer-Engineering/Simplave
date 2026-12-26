/**
 * Wiederaufsetzbare Uploads nach TUS 1.0.0.
 *
 * Drei Eigenheiten von oCIS bestimmen den Aufbau:
 *  - `Upload-Length` muss exakt bekannt sein; `creation-defer-length` wird
 *    nicht unterstuetzt. Uploads unbekannter Groesse sind damit ausgeschlossen.
 *  - Die Sitzung entsteht per POST auf den **Ordner**, nicht auf die Dateiadresse.
 *    POST auf den Dateipfad beantwortet oCIS 8.2 mit 412.
 *  - Die Location aus Schritt 1 zeigt auf `/data/<jwt>`, oft mit dem internen
 *    Host `easyerp-ocis`. Der BFF spricht in Host-Prod Loopback; die Location
 *    wird auf denselben Ursprung wie `base` umgeschrieben, fremde Urspruenge
 *    bleiben abgewiesen. Der Browser bekommt die Adresse nie
 *    (Sicherheitsauflage 1).
 *
 * Zwei Kodierungen treffen in diesem Modul aufeinander und werden nicht
 * verwechselt: der Pfad wird genau einmal fuer die Adresse kodiert -- und zwar
 * ausschliesslich von `webdavUrl` -- waehrend der Dateiname zusaetzlich
 * base64-kodiert in `Upload-Metadata` reist. In die Metadaten geht deshalb die
 * entkodierte Form, nicht die Adressform.
 *
 * Die Sitzungen liegen im Arbeitsspeicher: ein Neustart waehrend eines Uploads
 * verwirft sie, der Browser beginnt die Datei neu. Bewusst so -- eine Tabelle
 * dafuer waere dauerhafter Zustand fuer einen seltenen Fall.
 */
import { randomUUID } from "node:crypto";

import { filesErrorCodeForStatus } from "./error-messages";
import { OcisRequestError } from "./ocis-graph";
import { FilesPathError, normalizeRelativePath, parentPathOf, webdavUrl } from "./ocis-paths";

/**
 * `OCIS_URL` im Container. Die TUS-Location traegt diesen Ursprung, der BFF
 * spricht in Host-Prod aber `http://127.0.0.1:9200`. Muss mit
 * `OCIS_INTERNAL_URL` in `docker.server.ts` uebereinstimmen.
 */
const OCIS_SERVICE_ORIGIN = "http://easyerp-ocis:9200";

const TUS_VERSION = "1.0.0";
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

/** Wie im Graph- und WebDAV-Client: 0 heisst "es kam keine Antwort". */
const NO_STATUS = 0;

/** Nur `^\d+$` -- `Number` allein nimmt auch `"0x10"`, `"+8"` und `"1e1"` an. */
const DIGITS_ONLY = /^\d+$/u;

export type UploadSession = {
  id: string;
  uploadUrl: string;
  driveId: string;
  path: string;
  sizeBytes: number;
  offset: number;
  profileId: string;
  expiresAt: number;
};

const sessions = new Map<string, UploadSession>();

/**
 * Eine Byteangabe, mit der sich rechnen laesst.
 *
 * Groesse und Versatz kommen aus dem Browser bzw. aus einer Kopfzeile von oCIS.
 * Ohne diese Pruefung stuende `NaN`, `1e+21` oder `-1` in `Upload-Length` --
 * oCIS antwortete mit 400, und die Oberflaeche meldete "Dienst nicht
 * erreichbar" auf einen Eingabefehler.
 */
function isByteCount(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

/**
 * Die Abbildung der Status liegt in `error-messages.ts` und wird mit dem
 * Zusammenhang `"upload"` aufgerufen. Er ist es, der hier zwei Status anders
 * liest als beim WebDAV-Client: 409 ist der Versatzkonflikt von TUS (der
 * gesendete `Upload-Offset` passt nicht zu dem, den der Server hat), 412 ist
 * eine nicht unterstuetzte Protokollversion -- kein Zielkonflikt. Jeder
 * uebrige Client-Fehler ist ein Verstoss gegen das Protokoll und kein Ausfall
 * des Dienstes; das trennt 413 (Abschnitt reicht ueber die angekuendigte
 * Gesamtlaenge hinaus) von einem echten 502.
 */
const codeForStatus = (status: number) => filesErrorCodeForStatus(status, "upload");

/**
 * Stellt die Anfrage und macht aus einem Fehlschlag einen `OcisRequestError`.
 *
 * Der geworfene Fehler traegt weder Antwortkoerper noch Grund weiter
 * (Sicherheitsauflage 6): `fetch` haengt an seinen Fehlern die Anfrage samt
 * Kopfzeilen an, und darin steht das Bearer-Token.
 */
async function tus(
  url: string,
  token: string,
  init: { method: string; headers?: Record<string, string>; body?: BodyInit },
): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: init.method,
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${token}`,
        "Tus-Resumable": TUS_VERSION,
        ...(init.headers ?? {}),
      },
      ...(init.body === undefined ? {} : { body: init.body }),
    });
  } catch {
    throw new OcisRequestError(NO_STATUS, "ocis_unavailable");
  }
  if (!response.ok) throw new OcisRequestError(response.status, codeForStatus(response.status));
  return response;
}

/**
 * Die Wurzel des Space ist kein Eintrag -- in sie hochzuladen hiesse, den Space
 * selbst zu ueberschreiben (Sicherheitsauflage 5). Die `..`-Pruefung und die
 * Kodierung bleiben in `ocis-paths`; hier kommt nur die Zusage dazu, dass ein
 * Pfad auf eine Datei zeigt.
 */
function requireUploadPath(path: string): string {
  const relative = normalizeRelativePath(path);
  if (relative === "") throw new FilesPathError("invalid_path");
  return relative;
}

/**
 * Loest die Location gegen die Basis auf und laesst nur denselben Ursprung
 * durch.
 *
 * Beides ist noetig: TUS erlaubt eine relative Location (`/data/…`), die
 * `fetch` ohne Aufloesung nicht annimmt -- und eine Location auf fremden
 * Ursprung wuerde beim naechsten Abschnitt unser Bearer-Token an genau diesen
 * fremden Ursprung senden. Die Adresse aus einer Antwort ist eine Eingabe.
 *
 * Anmeldedaten in der Location werden abgewiesen und nicht bloss ignoriert:
 * `URL.origin` laesst `user:pass` weg, eine Location wie
 * `https://boese:geheim@files.example/data/abc` bestuende den Ursprungsvergleich
 * also -- und wir speicherten und riefen sie samt der Anmeldedaten auf.
 */
/**
 * oCIS 8 legt die Sitzung an der **Sammlung** an, nicht an der Dateiadresse.
 * POST auf den Dateipfad antwortet mit 412 (`not found: <name>`).
 */
function collectionUrl(base: string, driveId: string, filePath: string): string {
  const url = webdavUrl(base, driveId, parentPathOf(filePath));
  return url.endsWith("/") ? url : `${url}/`;
}

function sameOriginLocation(base: string, response: Response): string {
  const location = response.headers.get("location");
  if (location === null) throw new OcisRequestError(response.status, "upload_failed");

  let resolved: URL;
  let expectedOrigin: string;
  try {
    resolved = new URL(location, base);
    expectedOrigin = new URL(base).origin;
  } catch {
    throw new OcisRequestError(response.status, "upload_failed");
  }
  if (resolved.username !== "" || resolved.password !== "") {
    throw new OcisRequestError(response.status, "upload_failed");
  }
  if (resolved.origin === expectedOrigin) {
    return resolved.toString();
  }
  // Host-Prod: Location traegt OCIS_URL (easyerp-ocis), der BFF holt ueber Loopback.
  if (resolved.origin === new URL(OCIS_SERVICE_ORIGIN).origin) {
    return new URL(resolved.pathname + resolved.search + resolved.hash, expectedOrigin).toString();
  }
  throw new OcisRequestError(response.status, "upload_failed");
}

export function encodeUploadMetadata(values: Record<string, string>): string {
  return Object.entries(values)
    .map(([key, value]) => `${key} ${Buffer.from(value, "utf8").toString("base64")}`)
    .join(",");
}

export async function createUpload(
  base: string,
  token: string,
  driveId: string,
  path: string,
  sizeBytes: number,
): Promise<{ uploadUrl: string }> {
  const relative = requireUploadPath(path);
  // Eigener Code: die Groesse kommt aus der Anfrage, und `upload_failed` waere
  // hier die falsche Aussage -- es gab noch keinen Dienst, der versagt haette.
  if (!isByteCount(sizeBytes)) throw new OcisRequestError(NO_STATUS, "invalid_size");

  // Der Name kommt aus dem geprueften Pfad: `normalizeRelativePath` schliesst
  // leere Segmente aus, das letzte Segment ist also immer ein Dateiname.
  const filename = relative.slice(relative.lastIndexOf("/") + 1);

  const response = await tus(collectionUrl(base, driveId, relative), token, {
    method: "POST",
    headers: {
      "Upload-Length": String(sizeBytes),
      "Upload-Metadata": encodeUploadMetadata({ filename }),
    },
  });
  return { uploadUrl: sameOriginLocation(base, response) };
}

/**
 * Uebertraegt einen Abschnitt und gibt den vom Server bestaetigten Versatz
 * zurueck.
 *
 * Der bestaetigte Versatz wird eingeklammert: er darf nicht hinter den
 * gesendeten zuruecklaufen und nicht ueber das hinausgehen, was gesendet wurde.
 * Ohne die untere Grenze setzte eine fehlende Kopfzeile den Fortschritt auf 0
 * zurueck -- `Number(null)` ist 0 und besteht jede Endlichkeitspruefung. Nach
 * oben bleibt Luft fuer einen Teilschreibvorgang: TUS erlaubt, dass der Server
 * weniger bestaetigt als er bekam.
 */
export async function sendChunk(
  uploadUrl: string,
  token: string,
  offset: number,
  chunk: ArrayBuffer | Uint8Array,
): Promise<{ offset: number }> {
  if (!isByteCount(offset)) throw new OcisRequestError(NO_STATUS, "upload_failed");

  const response = await tus(uploadUrl, token, {
    method: "PATCH",
    headers: {
      "Upload-Offset": String(offset),
      "Content-Type": "application/offset+octet-stream",
    },
    // `BodyInit` schliesst eine `Uint8Array` auf einem `SharedArrayBuffer` aus.
    // Die entsteht hier nicht -- der Abschnitt kommt aus dem Anfragekoerper.
    body: chunk as BodyInit,
  });

  const raw = response.headers.get("upload-offset");
  if (raw === null || !DIGITS_ONLY.test(raw)) {
    throw new OcisRequestError(response.status, "upload_failed");
  }
  const next = Number(raw);
  if (!isByteCount(next) || next < offset || next > offset + chunk.byteLength) {
    throw new OcisRequestError(response.status, "upload_failed");
  }
  return { offset: next };
}

export function newUploadSessionId(): string {
  return randomUUID();
}

export function defaultSessionExpiry(): number {
  return Date.now() + SESSION_TTL_MS;
}

/**
 * Raeumt abgelaufene Sitzungen weg.
 *
 * Ein abgebrochener Upload wird nie wieder abgefragt -- `getUpload` allein
 * wuerde ihn also nie loeschen. Aufgeraeumt wird deshalb bei jeder neuen
 * Sitzung: das ist der einzige Weg, auf dem die Karte ueberhaupt waechst, und
 * damit die Stelle, an der das Aufraeumen etwas kostet und etwas bringt. Ein
 * Intervall waere hier falsch -- es hielte den Prozess je Worker wach.
 */
function pruneExpired(now: number): void {
  for (const [id, session] of sessions) {
    if (session.expiresAt <= now) sessions.delete(id);
  }
}

export function rememberUpload(session: UploadSession): void {
  pruneExpired(Date.now());
  sessions.set(session.id, session);
}

/**
 * Liest eine Sitzung, ohne sie zu entfernen.
 *
 * Die Kennung ist eine Eingabe aus dem Browser: sie ist zufaellig (UUID v4) und
 * damit nicht erratbar, aber sie allein berechtigt nicht. Erst der Nachweis der
 * Person entscheidet -- die Kennung der Person muss der Aufrufer aus dem
 * Zugriffskontext nehmen, nie aus der Anfrage. Weil ein Profil in
 * `public.profiles` genau zu einem Mandanten gehoert, bindet diese Pruefung die
 * Sitzung zugleich an den Mandanten.
 *
 * Fremde Person und unbekannte Kennung ergeben dieselbe Antwort -- sonst waere
 * die Sitzungskennung ein Existenz-Orakel.
 */
export function getUpload(id: string, profileId: string): UploadSession | null {
  const session = sessions.get(id);
  if (session === undefined) return null;
  if (session.expiresAt <= Date.now()) {
    sessions.delete(id);
    return null;
  }
  if (session.profileId !== profileId) return null;
  return session;
}

/**
 * Schreibt den bestaetigten Fortschritt fest und meldet, ob es eine Sitzung gab.
 *
 * Die Person wird geprueft wie beim Lesen: die Sitzung traegt sie selbst, die
 * Grenze braucht also keine Aufrufreihenfolge in einer spaeteren Route. Ohne
 * diese Pruefung schriebe jede fremde Kennung in eine fremde Upload-Sitzung.
 *
 * Der Rueckgabewert trennt "Fortschritt festgeschrieben" von "die Sitzung ist
 * weg" -- eine Route, die beides nicht unterscheiden kann, meldet einem
 * abgelaufenen Upload Erfolg.
 *
 * Der Versatz darf nicht zuruecklaufen und nicht ueber die angekuendigte
 * Gesamtlaenge hinausgehen. Beides waere ein Protokollverstoss, und beides
 * stillschweigend zu uebernehmen waere schlimmer als ein Fehler: ein
 * zurueckgesetzter Versatz laesst den Browser endlos dieselben Bytes senden,
 * ein zu grosser laesst den Upload als vollstaendig erscheinen, obwohl Bytes
 * fehlen.
 */
export function updateUploadOffset(id: string, profileId: string, offset: number): boolean {
  const session = getUpload(id, profileId);
  if (session === null) return false;
  if (!isByteCount(offset) || offset < session.offset || offset > session.sizeBytes) {
    throw new OcisRequestError(NO_STATUS, "upload_failed");
  }
  sessions.set(id, { ...session, offset });
  return true;
}

/**
 * Vergisst eine Sitzung -- nur die der eigenen Person.
 *
 * Wie beim Fortschreiben: eine nackte Kennung liesse jede fremde Sitzung
 * abbrechen.
 */
export function forgetUpload(id: string, profileId: string): void {
  if (getUpload(id, profileId) !== null) sessions.delete(id);
}

// Nur fuer Tests: die Karte ist Modulzustand, und ohne diese beiden Zugriffe
// liesse sich weder ein Lauf isolieren noch belegen, dass der Speicher
// abgebrochener Sitzungen tatsaechlich wieder frei wird.

export function resetUploadSessionsForTests(): void {
  sessions.clear();
}

export function uploadSessionCountForTests(): number {
  return sessions.size;
}
