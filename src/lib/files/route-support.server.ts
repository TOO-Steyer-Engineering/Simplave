/**
 * Die gemeinsame Form aller `/api/files/*`-Routen.
 *
 * Drei Dinge macht jede dieser Routen, und alle drei sind Grenzen -- deshalb
 * stehen sie hier einmal und nicht in jeder Route noch einmal:
 *
 * 1. **Die Space-Kennung aus dem Browser wird geprueft, bevor damit gearbeitet
 *    wird** (Sicherheitsauflage 2). `withCheckedDrive` ist der einzige Weg,
 *    eine Kennung aus der Anfrage zu benutzen -- wer diesen Kontext bekommt,
 *    hat beide Klammern hinter sich.
 *
 *    Das ist Konvention und nicht Konstruktion, und wer sich auf mehr
 *    verlaesst, irrt: `withUserToken` ist aus `access.server` exportiert und
 *    wird von zwei Routen unmittelbar benutzt. `spaces` holt die
 *    Bereichsliste und bekommt gar keine Kennung; `upload/[sessionId]`
 *    arbeitet mit der Kennung aus der beim Eroeffnen geprueften Sitzung.
 *    Beide sind unbedenklich, weil keine eine Kennung aus der Anfrage nimmt --
 *    und genau das ist die Regel, an die sich eine dritte Route zu halten hat.
 *    Ein Importverbot koennte sie nicht ausdruecken: es traefe die zwei
 *    erlaubten Faelle und nicht den verbotenen.
 * 2. **Der Pfad wird gelesen und geprueft, nie uebernommen**
 *    (Sicherheitsauflage 3). Er bleibt dabei dekodiert -- kodiert wird erst an
 *    der WebDAV-Grenze, genau einmal (Spec, "Dateioperationen").
 * 3. **Nach aussen geht ein Code, nie der Wortlaut von oCIS** (Auflagen 1
 *    und 6: kein oCIS-Zeiger und kein Token verlaesst den Server).
 *    `filesErrorResponse` ist die einzige Stelle, an der aus einem Fehler eine
 *    Antwort wird; ein Aufrufer, der einen Fehlertext selbst formuliert, faellt
 *    beim Lesen auf.
 *
 * Wo Space und Pfad stehen, ist dabei keine Wahl der einzelnen Route:
 * **`GET` und `DELETE` adressieren ueber die Abfragezeichenkette, `POST` und
 * `PATCH` ueber den JSON-Koerper.** Zwei Formen fuer dieselbe Angabe waeren
 * fuer jede Oberflaeche, die darauf aufsetzt, eine Fehlerquelle -- und der
 * Koerper ist zugleich die sicherere Form: ein Pfad in der Abfragezeichenkette
 * landet in Server- und Proxy-Protokollen, ein Koerper nicht. `readTarget`
 * liest die eine Form, `readBodyTarget` die andere; eine Route, die selbst
 * liest, faellt beim Lesen auf.
 */
import "server-only";

import {
  readTenantSpace,
  withUserToken,
  type FilesAccess,
  type FilesUserContext,
} from "./access.server";
import { isReservedCompanyPath } from "./cases-space";
import { FILES_KNOWN_ERROR_CODES } from "./error-messages";
import { listMyDrives, listSharedWithMe, OcisRequestError } from "./ocis-graph";
import { FilesPathError, normalizeRelativePath } from "./ocis-paths";
import { pathContainsSensitiveSiteDocument } from "./site-document-guard";
import { canSeeCommercialProjectFiles } from "./site-document-guard.server";
import { assertDriveAllowed, FilesAccessError, isTenantBoundDrive } from "./space-guard";

/** Space und Pfad, wie sie in der Anfrage stehen -- geprueft und dekodiert. */
export type FilesTarget = { driveId: string; path: string };

/**
 * Liest `driveId` und `path` aus der Abfragezeichenkette.
 *
 * Eine fehlende Kennung ergibt denselben Code wie eine fremde: `not_found`.
 * Beides ist "diesen Space gibt es fuer dich nicht", und ein eigener Code fuer
 * die fehlende waere ein Unterschied, an dem sich Kennungen durchprobieren
 * liessen. Abgewiesen wird sie hier und nicht erst in der Space-Pruefung, damit
 * eine offensichtlich unbrauchbare Anfrage keinen Aufruf an oCIS ausloest.
 */
export function readTarget(request: Request): FilesTarget {
  const params = new URL(request.url).searchParams;
  const driveId = (params.get("driveId") ?? "").trim();
  if (driveId === "") throw new FilesAccessError("not_found");
  return { driveId, path: normalizeRelativePath(params.get("path") ?? "") };
}

/**
 * Wie `readTarget`, aber fuer Aufrufe, die einen Eintrag meinen.
 *
 * Die Wurzel eines Space ist kein Eintrag: sie herunterzuladen, umzubenennen
 * oder zu loeschen sind Wege, den Space selbst anzufassen (Sicherheitsauflage
 * 5). Die WebDAV-Schicht weist den leeren Pfad ebenfalls ab -- hier faellt er
 * schon, bevor ein Aufruf rausgeht.
 */
export function readEntryTarget(request: Request): FilesTarget {
  const target = readTarget(request);
  if (target.path === "") throw new FilesPathError("invalid_path");
  return target;
}

/**
 * Space und Pfad aus dem JSON-Koerper -- und der Koerper selbst.
 *
 * Er kommt mit zurueck, weil sich ein Anfragekoerper nur einmal lesen laesst:
 * was eine Aktion darueber hinaus braucht -- eine Groesse, eine Zielperson,
 * eine Rolle --, kann sie sonst nicht mehr erreichen. Geprueft ist hier nur,
 * was jede Aktion gleich prueft; jedes weitere Feld prueft die Aktion, die es
 * braucht.
 */
export type FilesBodyTarget = FilesTarget & { body: Record<string, unknown> };

/** Space, Ordner und der Name, den eine Person vergibt. */
export type FilesNamedTarget = FilesBodyTarget & { name: string };

/**
 * So lang darf ein Name werden, den eine Person vergibt.
 *
 * Die Grenze steht hier und nicht in `ocis-paths`: dort laufen auch die Namen
 * durch, die oCIS liefert, und ein zu langer Name aus einer Migration soll
 * seinen Eintrag in der Liste behalten, nicht verschwinden.
 */
const MAX_NAME_LENGTH = 255;

const stringOf = (value: unknown) => (typeof value === "string" ? value : "");

/**
 * Der JSON-Koerper als Objekt -- oder ein leeres, wenn keines ankam.
 *
 * Ein unlesbarer Koerper wird nicht eigens gemeldet: ohne brauchbare Angaben
 * fehlt die Space-Kennung, und deren Fehlen hat schon einen Code. Ein eigener
 * waere ein Unterschied, an dem sich die Form der Anfrage abtasten liesse.
 */
async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return {};
  }
  return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : {};
}

/**
 * Wie `readTarget`, aber fuer die Verben, die einen Koerper tragen -- `POST`
 * und `PATCH`.
 *
 * Der leere Pfad bleibt hier gueltig: einen Ordner in der Wurzel eines Space
 * anzulegen ist erlaubt. Eine Aktion, die einen **vorhandenen** Eintrag meint,
 * weist ihn selbst ab (Sicherheitsauflage 5) -- so wie `readEntryTarget` es
 * auf der anderen Seite tut.
 */
export async function readBodyTarget(request: Request): Promise<FilesBodyTarget> {
  const body = await readJsonObject(request);
  const driveId = stringOf(body.driveId).trim();
  if (driveId === "") throw new FilesAccessError("not_found");
  return { driveId, path: normalizeRelativePath(stringOf(body.path)), body };
}

/**
 * Wie `readBodyTarget`, um den Namen erweitert, den die Person vergibt.
 *
 * Der Name kommt ungefuegt zurueck. Ob er an `path` oder an dessen Elternordner
 * gehoert, entscheidet die Aktion; geprueft wird er dort von
 * `joinRelativePath`, der einzigen Stelle mit dieser Pruefung. Nur die Laenge
 * faellt hier, denn sie haengt nicht davon ab, wohin der Name gehoert.
 */
export async function readNamedTarget(
  request: Request,
  nameField: "name" | "newName",
): Promise<FilesNamedTarget> {
  const target = await readBodyTarget(request);
  const name = stringOf(target.body[nameField]).trim();
  if (name.length > MAX_NAME_LENGTH) throw new FilesPathError("invalid_name");
  return { ...target, name };
}

/**
 * Verlangt `files.write`.
 *
 * `files.read` genuegt zum Veraendern nicht -- die beiden Rechte sind getrennt,
 * weil Lesen und Aendern verschiedene Entscheidungen sind (Spec, "Rechte").
 * Aufgerufen wird das **vor** dem Lesen von Pfad und Namen: sonst waere die
 * Fehlermeldung einer Person ohne Schreibrecht ein Hinweis darauf, was mit dem
 * Recht moeglich gewesen waere.
 */
export function assertCanWrite(access: FilesAccess): void {
  if (!access.canWrite) throw new FilesAccessError("forbidden");
}

/**
 * Verlangt `files.share`.
 *
 * `files.write` genuegt zum Freigeben nicht: Schreiben aendert Inhalt,
 * Freigeben aendert, wer den Inhalt ueberhaupt sieht (Spec, "Rechte"). Wie
 * beim Schreibrecht steht die Pruefung vor dem Lesen der uebrigen Angaben --
 * und sie steht hier neben `assertCanWrite`, damit es fuer diese Entscheidung
 * nicht zwei Formulierungen gibt.
 */
export function assertCanShare(access: FilesAccess): void {
  if (!access.canShare) throw new FilesAccessError("forbidden");
}

/**
 * Der Projekt-Space gehoert dem wirksamen Mandanten -- oder er ist nicht da.
 *
 * Die Space-Liste der Person allein zieht die Mandantengrenze nicht: oCIS kennt
 * keine Mandanten, und eine einmal erteilte Mitgliedschaft im Unternehmens-Space
 * eines Mandanten bleibt bestehen, wenn die Person in einen zweiten wechselt.
 * Ohne diese zweite Klammer waere der Unternehmens-Space des einen Mandanten im
 * anderen les-, schreib- und freigebbar -- jede Einzelpruefung greift dabei
 * richtig, erst ihre Kombination fuehrt hinueber.
 *
 * Gelesen wird nur, wenn es darauf ankommt: der persoenliche Space und die
 * eingehenden Freigaben gehoeren keinem Mandanten, und fuer sie faellt dieser
 * Abruf weg.
 */
async function assertDriveInTenant(access: FilesAccess, driveId: string): Promise<void> {
  if (driveId !== (await readTenantSpace(access.tenantId))) {
    throw new FilesAccessError("not_found");
  }
}

/**
 * Fuehrt `fn` im Namen der Person aus -- aber erst, wenn die Kennung zu einem
 * Space gehoert, der ihr **in diesem Mandanten** offensteht.
 *
 * Die Erlaubnisliste ist die **Vereinigung** aus eigenen Spaces und eingehenden
 * Freigaben. `listMyDrives` filtert den virtuellen Shares-Behaelter als
 * Listenhygiene heraus, und genau dessen Kennung tragen die eingehenden
 * Freigaben: wer die Liste auf `listMyDrives` verkuerzt, sperrt jede Freigabe
 * aus, die an die Person geht.
 *
 * Darueber liegt die Mandantenklammer (siehe `assertDriveInTenant`). Beide
 * zusammen sind Sicherheitsauflage 2; keine der beiden genuegt allein.
 */
export async function withCheckedDrive<T>(
  access: FilesAccess,
  driveId: string,
  fn: (ctx: FilesUserContext) => Promise<T>,
): Promise<T> {
  return withUserToken(access, async (ctx) => {
    const [own, incoming] = await Promise.all([
      listMyDrives(ctx.base, ctx.token),
      listSharedWithMe(ctx.base, ctx.token),
    ]);
    // Externe Projektmitglieder: nur eingehende Freigaben, kein eigener oder Firmen-Space.
    const allowed = access.shareOnly ? incoming : [...own, ...incoming];
    assertDriveAllowed(driveId, allowed);
    if (isTenantBoundDrive(driveId, allowed)) await assertDriveInTenant(access, driveId);
    return fn(ctx);
  });
}

/**
 * Unternehmens-Routen duerfen `ERP` nicht anfassen.
 *
 * Fehlt die Zuordnung oder ist der Drive ein anderer, ist der Name `ERP` ein
 * ganz normaler Ordner. Cases-Routen rufen das nicht auf.
 */
export async function assertCompanyPathAllowed(
  access: FilesAccess,
  driveId: string,
  path: string,
): Promise<void> {
  if (!isReservedCompanyPath(path)) return;
  const company = await readTenantSpace(access.tenantId);
  if (company !== null && company === driveId) {
    throw new FilesAccessError("not_found");
  }
}

/**
 * Wie `withCheckedDrive`, zusaetzlich mit der Unternehmens-Sperre fuer `ERP`.
 *
 * Ein Pfad auf der reservierten Wurzel ergibt `not_found`, bevor oCIS nach dem
 * Inhalt gefragt wird -- sonst waere die Antwort ein Orakel fuer den Ast, den
 * der Tab Unternehmen nicht zeigen darf. Cases-Routen benutzen weiter
 * `withCheckedDrive` ohne Pfad: sie schreiben absichtlich unter `ERP/`.
 */
/**
 * Kaufmännische Namen bleiben für ein Baustellenkonto unsichtbar.
 * Dieselbe Antwort wie bei einem fehlenden Pfad, damit die Namen kein Orakel sind.
 */
export async function assertCommercialPathAllowed(path: string): Promise<void> {
  if (!pathContainsSensitiveSiteDocument(path)) return;
  if (await canSeeCommercialProjectFiles()) return;
  throw new FilesAccessError("not_found");
}

export async function withCheckedTarget<T>(
  access: FilesAccess,
  target: FilesTarget,
  fn: (ctx: FilesUserContext) => Promise<T>,
): Promise<T> {
  await assertCompanyPathAllowed(access, target.driveId, target.path);
  await assertCommercialPathAllowed(target.path);
  return withCheckedDrive(access, target.driveId, fn);
}

/** Der Code fuer alles, was diese Schicht nicht benennen kann. */
const UNKNOWN_CODE = "unknown";

/**
 * Die Antworten tragen den Inhalt genau einer Person und eines Mandanten. Ohne
 * `no-store` duerfte ein Zwischenspeicher auf dem Weg sie an die naechste
 * ausliefern -- dieselbe Auflage wie am `userinfo`-Endpunkt.
 */
const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Der HTTP-Status je Fehlercode.
 *
 * Nach aussen getragen fuer die eine Invariante, die diese Tabelle mit
 * `FILES_KNOWN_ERROR_CODES` verbindet: jeder bekannte Code hat hier eine Zeile,
 * und keine davon ist 500. Die beiden Listen bleiben getrennt -- Status→Code
 * (`error-messages.ts`) deutet, was oCIS geantwortet hat, Code→Status sagt, was
 * *wir* antworten, und die neun Codes aus eigenen Pruefungen entstehen nie aus
 * einem Status. Was fehlte, war die Klammer, nicht die Zusammenlegung: ein
 * kuenftiger Code ohne Zeile faellt sonst still in das `?? 500` unten und meldet
 * "Serverfehler" fuer eine Aussage ueber die Anfrage.
 *
 * Zwei Entscheidungen darin sind keine Selbstverstaendlichkeit:
 *
 * - `ocis_unauthorized` wird **502** und nicht 401. Ein 401 ist die Aufforderung
 *   an den Browser, sich neu anzumelden -- hier wurde aber *unser* Token von
 *   oCIS abgewiesen, und daran kann die angemeldete Person nichts aendern. Ein
 *   401 wuerde sie auf die Anmeldeseite schicken, die das Problem nicht loest.
 * - `tenant` wird **403** und nicht 401. Die Sitzung besteht, es fehlt der
 *   wirksame Mandant; erneutes Anmelden hilft ebenfalls nicht.
 * - `invalid_size` und `chunk_too_large` sind **4xx** und nicht 502, obwohl sie
 *   im Upload entstehen. Beides ist ein Fehler des Aufrufers: die angekuendigte
 *   Groesse fehlt, oder ein Abschnitt reicht ueber sie hinaus. 413 ist fuer den
 *   zweiten Fall der Status, den TUS 1.0.0 vorsieht -- ein Browser bekommt
 *   damit dieselbe Auskunft, gleich ob dieser Server oder oCIS den Fall
 *   bemerkt.
 */
export const FILES_STATUS_BY_CODE: ReadonlyMap<string, number> = new Map<string, number>([
  ["auth", 401],
  ["tenant", 403],
  ["forbidden", 403],
  ["module_disabled", 403],
  ["share_cross_tenant", 403],
  ["company_space_undeletable", 403],
  ["not_found", 404],
  ["invalid_path", 400],
  ["invalid_name", 400],
  ["invalid_size", 400],
  ["conflict", 409],
  ["chunk_too_large", 413],
  ["locked", 423],
  ["quota_exceeded", 507],
  ["ocis_unauthorized", 502],
  ["ocis_unavailable", 502],
  ["upload_failed", 502],
]);

/**
 * Der Code, den ein Fehler nach aussen tragen darf.
 *
 * Gelesen wird `code` nur von den drei Fehlertypen dieses Moduls und nur, wenn
 * er auf der Liste der bekannten Codes steht. Ein fremder Fehler koennte selbst
 * ein Feld `code` tragen (`ENOENT`, `ECONNREFUSED`) -- das waere eine Aussage
 * ueber die Innereien des Servers und nicht ueber die Anfrage.
 *
 * Der unbekannte Fall wird protokolliert, aber nur mit dem **Namen** des
 * Fehlers. Weder Meldung noch Ursache noch Stapel gehen ins Protokoll: an einem
 * Fehler aus `fetch` haengt die Anfrage samt Kopfzeilen, und darin steht das
 * Bearer-Token (Sicherheitsauflage 6).
 */
function codeOf(error: unknown): string {
  if (
    error instanceof FilesAccessError ||
    error instanceof FilesPathError ||
    error instanceof OcisRequestError
  ) {
    if (FILES_KNOWN_ERROR_CODES.has(error.code)) return error.code;
  }
  console.error(
    "[files] Unerwarteter Fehler in einer Route:",
    error instanceof Error ? error.name : typeof error,
  );
  return UNKNOWN_CODE;
}

/**
 * Die einzige Antwortform fuer einen Fehlschlag: `{ error: <code> }`.
 *
 * Die Oberflaeche uebersetzt den Code ueber `filesErrorMessage`. Der Wortlaut
 * von oCIS erreicht sie nie -- und aus dieser Antwort laesst sich auch nicht
 * ablesen, wie der interne Dienst heisst oder erreichbar ist.
 */
export function filesErrorResponse(error: unknown): Response {
  const code = codeOf(error);
  return Response.json(
    { error: code },
    { status: FILES_STATUS_BY_CODE.get(code) ?? 500, headers: NO_STORE },
  );
}

export function filesJsonResponse(body: unknown): Response {
  return Response.json(body, { headers: NO_STORE });
}
