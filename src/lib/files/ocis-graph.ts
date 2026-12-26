/**
 * LibreGraph-Client: Spaces, Nutzer, Freigaben.
 *
 * Arbeitsteilung wie von oCIS vorgesehen -- Graph fuer Kennungen, Metadaten und
 * Berechtigungen, WebDAV fuer Bytes. Dieses Modul fasst deshalb **keinen**
 * Dateiinhalt an; das ist die eine Haelfte von Sicherheitsauflage 4. Die andere
 * ist die Trennung der Identitaeten: die Verwaltungsaufrufe stehen unten in
 * einem eigenen Abschnitt und benennen ihren Token `serviceToken`, alles
 * darueber laeuft im Namen der angemeldeten Person. Wer eine Verwaltungsfunktion
 * mit einem Personen-Token aufruft (oder umgekehrt), sieht es an der Signatur.
 *
 * Rollen-Kennungen werden zur Laufzeit aufgeloest: die LibreGraph-Spezifikation
 * verlangt ausdruecklich, dass Clients sie als undurchsichtig behandeln, weil
 * eigene Rollen UUIDs verwenden.
 */
import { filesErrorCodeForStatus } from "./error-messages";
import { encodeSegment, joinRelativePath, normalizeRelativePath } from "./ocis-paths";

/**
 * Ein Fehler ohne Antwort hat keinen HTTP-Status. 0 steht fuer "es kam nichts
 * zurueck, das ein Status waere" -- die Oberflaeche entscheidet am Code und
 * nicht am Status, dieser Wert wird also nie uebersetzt.
 */
const NO_STATUS = 0;

/**
 * Der Fehler traegt genau zwei Angaben: den Status und einen stabilen Code.
 *
 * Weder Antwortkoerper noch Anfrage noch Grund werden uebernommen
 * (Sicherheitsauflage 6). Der Grund ist nicht Sparsamkeit: `fetch` haengt an
 * seinen Fehlern die Anfrage samt Kopfzeilen an, und die traegt das
 * Bearer-Token. Ein durchgereichtes `cause` waere damit ein Token in jedem
 * Protokoll, das Fehler ausgibt.
 */
export class OcisRequestError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string) {
    super(`oCIS-Anfrage fehlgeschlagen (${status}/${code})`);
    this.name = "OcisRequestError";
    this.status = status;
    this.code = code;
  }
}

/**
 * Die Abbildung der Status liegt in `error-messages.ts` und wird mit dem
 * Zusammenhang `"graph"` aufgerufen -- dieselbe Stelle, die auch der WebDAV-
 * und der TUS-Client benutzen. Der Zusammenhang ist noetig, weil 405, 412 und
 * 413 an dieser Schnittstelle etwas anderes bedeuten als bei einem Upload.
 */
const codeForStatus = (status: number) => filesErrorCodeForStatus(status, "graph");

/**
 * oCIS uebersetzt die Bezeichnungen seiner Rollendefinitionen und waehlt die
 * Sprache ohne diese Kopfzeile selbst -- die Betriebskonfiguration legt keine
 * fest. Angefordert wird deshalb Englisch, damit die Bezeichnung, die die
 * Rollenerkennung als Absicherung mitliest, in der erwarteten Sprache ankommt.
 */
const ACCEPT_LANGUAGE = "en-US, en;q=0.9";

async function request<T>(
  base: string,
  token: string,
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${base.replace(/\/+$/u, "")}${path}`, {
      method: init.method ?? "GET",
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "Accept-Language": ACCEPT_LANGUAGE,
        ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
    });
  } catch {
    throw new OcisRequestError(NO_STATUS, "ocis_unavailable");
  }
  if (!response.ok) throw new OcisRequestError(response.status, codeForStatus(response.status));
  return readJson<T>(response);
}

/**
 * Liest den Erfolgskoerper.
 *
 * Zwei Faelle, die es an dieser Schnittstelle wirklich gibt: eine Antwort ohne
 * Koerper (`DELETE`, teils `POST /invite`) und ein Erfolgsstatus mit fremdem
 * Koerper -- eine HTML-Seite mit Status 200 kommt vom Reverse-Proxy und nicht
 * von oCIS. Der erste Fall ist gueltig, der zweite bedeutet, dass der Dienst
 * nicht erreichbar war.
 */
async function readJson<T>(response: Response): Promise<T> {
  if (response.status === 204 || response.status === 205) return undefined as T;
  let text: string;
  try {
    text = await response.text();
  } catch {
    throw new OcisRequestError(response.status, "ocis_unavailable");
  }
  if (text.trim() === "") return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new OcisRequestError(response.status, "ocis_unavailable");
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function recordList(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

/**
 * LibreGraph-Sammlungen kommen in zwei Formen: OData `{ value: [...] }`
 * (`me/drives`, `users`) und seit oCIS 8.2 ein nacktes JSON-Array
 * (`roleDefinitions`). Ohne diese Klammer bleibt die Rollenliste leer, und
 * jede Freigabe scheitert als 502.
 */
function collectionEntries(body: unknown): Record<string, unknown>[] {
  if (Array.isArray(body)) return body.filter(isRecord);
  return isRecord(body) ? recordList(body.value) : [];
}

/**
 * Liest ein Textfeld. Fehlt es, ist es leer oder ist es kein Text, gilt es als
 * nicht vorhanden -- eine Kennung wie `"[object Object]"` aus einer Umwandlung
 * waere schlimmer als keine.
 */
function textOf(raw: Record<string, unknown>, key: string): string | null {
  const value = raw[key];
  return typeof value === "string" && value !== "" ? value : null;
}

/**
 * Ein Space, wie ihn die Bereichslisten beschreiben.
 *
 * `rootId` ist die Kennung der Space-Wurzel -- das Element, auf das eingeladen
 * wird, um jemanden Mitglied werden zu lassen. Sie ist `null`, wo es sie nicht
 * gibt: Eintraege aus `listSharedWithMe` sind Einhaengepunkte fremder Freigaben
 * und keine Spaces, in die wir einladen koennten.
 */
export type OcisDrive = { id: string; name: string; driveType: string; rootId: string | null };

/**
 * Am laufenden Dienst gemessen: `me/drives` liefert neben dem persoenlichen
 * Space einen Eintrag mit diesem Typ (`driveAlias: "virtual/shares"`). Er ist
 * kein Space, sondern der Behaelter fuer eingehende Freigaben.
 */
const VIRTUAL_DRIVE_TYPE = "virtual";

/** Typ, unter dem eingehende Freigaben in der Bereichsliste erscheinen. */
const MOUNTPOINT_DRIVE_TYPE = "mountpoint";

/**
 * Ein Eintrag ohne Kennung fliegt heraus.
 *
 * Diese Listen sind die Grundlage der spaeteren Space-Pruefung
 * (Sicherheitsauflage 2). Eine leere Kennung darin liesse eine leere Kennung
 * aus dem Browser durch, und die Pruefung waere fuer diesen Fall wertlos.
 *
 * Eine fehlende Wurzel laesst den Eintrag dagegen stehen: sie kostet nur die
 * Moeglichkeit einzuladen, waehrend ein weggelassener Eintrag die Person aus
 * einem Space aussperrte, den sie sehen darf.
 */
function toDrive(raw: Record<string, unknown>): OcisDrive | null {
  const id = textOf(raw, "id");
  if (id === null) return null;
  const root = isRecord(raw.root) ? raw.root : null;
  return {
    id,
    name: textOf(raw, "name") ?? "",
    driveType: textOf(raw, "driveType") ?? "",
    rootId: root === null ? null : textOf(root, "id"),
  };
}

// --- Im Namen der angemeldeten Person -------------------------------------

/**
 * Die eigenen Spaces -- persoenlich und die Projekt-Spaces, in denen die Person
 * Mitglied ist. Der persoenliche Space entsteht dabei von selbst: er wird beim
 * ersten Zugriff auf diesen Endpunkt angelegt, nicht von uns.
 *
 * Jeder Eintrag traegt die Kennung seiner Wurzel mit (`root.id`) -- dieselbe
 * Angabe, die auch die Antwort auf das Anlegen fuehrt. Sie ist der Weg, eine
 * Person zum Mitglied eines vorhandenen Space zu machen, ohne dass es dafuer
 * einen zweiten Abruf oder eine eigene Spalte braeuchte.
 *
 * Der virtuelle Shares-Eintrag wird herausgefiltert, weil er doppelt erschiene:
 * einmal als Bereich ohne eigenen Inhalt und einmal je Freigabe ueber
 * `listSharedWithMe`. Das ist Listenhygiene und **keine** Aussage darueber, dass
 * seine Kennung unerlaubt waere -- `listSharedWithMe` gibt genau diese Kennung
 * als erlaubten Space zurueck. Wer sie aus der Erlaubnisliste der
 * Space-Pruefung heraushielte, sperrte jede eingehende Freigabe aus.
 */
export async function listMyDrives(base: string, token: string): Promise<OcisDrive[]> {
  const body = await request<unknown>(base, token, "/graph/v1.0/me/drives");
  return collectionEntries(body)
    .map(toDrive)
    .filter(
      (drive): drive is OcisDrive => drive !== null && drive.driveType !== VIRTUAL_DRIVE_TYPE,
    );
}

/**
 * Eingehende Freigaben.
 *
 * Der Endpunkt liefert driveItems, keine Drives: jeder Eintrag ist der
 * Einhaengepunkt einer Freigabe im virtuellen Shares-Space. Als Kennung wird
 * deshalb `parentReference.driveId` uebernommen -- der Space, ueber den die
 * Freigabe erreichbar ist -- und nicht die Kennung des Einhaengepunkts, die
 * weder eine Space-Kennung ist noch als solche adressierbar waere. `name` ist
 * das erste Pfadsegment innerhalb dieses Space.
 *
 * Mehrere Freigaben teilen damit dieselbe Kennung. Das ist richtig so: fuer die
 * Space-Pruefung ist es eine erlaubte Kennung, fuer die Bereichsliste sind es
 * mehrere Eintraege.
 */
export async function listSharedWithMe(base: string, token: string): Promise<OcisDrive[]> {
  const body = await request<unknown>(
    base,
    token,
    "/graph/v1beta1/me/drive/sharedWithMe",
  );
  const shares: OcisDrive[] = [];
  for (const entry of collectionEntries(body)) {
    const parent = isRecord(entry.parentReference) ? entry.parentReference : null;
    const driveId = parent === null ? null : textOf(parent, "driveId");
    const name = textOf(entry, "name");
    if (driveId === null || name === null) continue;
    // Ohne Wurzel: der Eintrag ist ein Einhaengepunkt im Shares-Behaelter, kein
    // Space. Wer daran einlaedt, teilt eine fremde Freigabe weiter.
    shares.push({ id: driveId, name, driveType: MOUNTPOINT_DRIVE_TYPE, rootId: null });
  }
  return shares;
}

export type OcisOutgoingPermission = {
  id: string;
  userId: string | null;
  roleId: string | null;
  displayName: string | null;
};

export type OcisSharedByMeItem = {
  name: string;
  path: string;
  driveId: string;
  itemId: string;
  isFolder: boolean;
  permissions: OcisOutgoingPermission[];
};

function permissionFromEntry(entry: Record<string, unknown>): OcisOutgoingPermission | null {
  const id = textOf(entry, "id");
  if (id === null) return null;
  const grantedTo = isRecord(entry.grantedToV2) ? entry.grantedToV2 : null;
  const user = grantedTo !== null && isRecord(grantedTo.user) ? grantedTo.user : null;
  const roles = Array.isArray(entry.roles) ? entry.roles : [];
  const roleId = roles.find((role): role is string => typeof role === "string" && role !== "");
  return {
    id,
    userId: user === null ? null : textOf(user, "id"),
    roleId: roleId ?? null,
    displayName: user === null ? null : textOf(user, "displayName"),
  };
}

/**
 * Der Graph-Pfad der Elternangabe -- ohne `/drive/root:` und ohne bloßen Punkt.
 */
function parentRelativePath(raw: string | null): string {
  if (raw === null || raw === "" || raw === "." || raw === "/") return "";
  const stripped = raw.replace(/^\/drive\/root:/u, "");
  if (stripped === "" || stripped === "." || stripped === "/") return "";
  return normalizeRelativePath(stripped);
}

/**
 * Ausgehende Freigaben der angemeldeten Person.
 *
 * `GET /graph/v1beta1/me/drive/sharedByMe` liefert die Elemente, die diese
 * Person selbst geteilt hat -- nicht alle Freigaben, die sie in einem
 * Unternehmens-Space verwalten koennte. Der Space steht in
 * `parentReference.driveId`, der Pfad wird aus Elternpfad und Namen gebaut.
 */
export async function listSharedByMe(base: string, token: string): Promise<OcisSharedByMeItem[]> {
  const body = await request<unknown>(base, token, "/graph/v1beta1/me/drive/sharedByMe");
  const items: OcisSharedByMeItem[] = [];
  for (const entry of collectionEntries(body)) {
    const parent = isRecord(entry.parentReference) ? entry.parentReference : null;
    const driveId = parent === null ? null : textOf(parent, "driveId");
    const name = textOf(entry, "name");
    const itemId = textOf(entry, "id");
    if (driveId === null || name === null || itemId === null) continue;
    let path: string;
    try {
      path = joinRelativePath(parentRelativePath(parent === null ? null : textOf(parent, "path")), name);
    } catch {
      continue;
    }
    const permissions = collectionEntries({ value: entry.permissions })
      .map(permissionFromEntry)
      .filter((permission): permission is OcisOutgoingPermission => permission !== null);
    items.push({
      name,
      path,
      driveId,
      itemId,
      isFolder: isRecord(entry.folder),
      permissions,
    });
  }
  return items;
}

export type OcisShareRole = { id: string; kind: "viewer" | "editor" };

type ShareRoleKind = OcisShareRole["kind"];

/**
 * Die Art des Elements, fuer das eine Rolle gelten soll.
 *
 * oCIS fuehrt fuer Dateien, Ordner und Space-Wurzeln getrennte Rollen, von
 * denen mehrere dieselbe Bezeichnung tragen ("Can edit"), und prueft beim
 * Einladen die Anwendbarkeit. Eine ohne die Art ermittelte Kennung ist deshalb
 * fuer die Haelfte der Faelle die falsche, und oCIS weist das Einladen ab.
 * `root` ist die Space-Wurzel: darauf einzuladen ist der Weg, jemanden Mitglied
 * eines Space werden zu lassen.
 */
export type OcisItemKind = "file" | "folder" | "root";

/** Die Bedingung, mit der eine Rollendefinition ihre Art benennt. */
const CONDITION_MARKER: Record<OcisItemKind, string> = {
  file: "@Resource.File",
  folder: "@Resource.Folder",
  root: "@Resource.Root",
};

/**
 * Die Bezeichnung entscheidet nur den Gleichstand, nicht die Zuordnung.
 *
 * Sie ist uebersetzt und damit kein tragendes Merkmal (siehe
 * `ACCEPT_LANGUAGE`). Wo sie ankommt, ist sie trotzdem die genauere Auskunft:
 * "Can edit" und "Can edit without versions" haben beide Lese- und
 * Schreibaktionen und lassen sich an der Aktionsliste allein nicht trennen.
 * Verglichen wird die genaue Bezeichnung, keine Teilzeichenkette.
 */
const ROLE_KIND_BY_LABEL = new Map<string, ShareRoleKind>([
  ["can view", "viewer"],
  ["can edit", "editor"],
]);

/** Ohne diese Aktion gibt die Rolle den Inhalt nicht heraus. */
const READ_ACTIONS = ["/content/read"];

/** Aktionen, die Inhalt oder Ablage veraendern. */
const WRITE_ACTIONS = [
  "/content/update",
  "/upload/create",
  "/children/create",
  "/standard/delete",
  "/path/update",
  "/versions/update",
  "/deleted/delete",
  "/deleted/update",
];

/** Wer Berechtigungen setzen darf, ist Verwalter und kommt nicht in Frage. */
const MANAGER_ACTIONS = ["/permissions/create", "/permissions/update", "/permissions/delete"];

const hasAction = (actions: string[], suffixes: string[]) =>
  suffixes.some((suffix) => actions.some((action) => action.endsWith(suffix)));

function normalizedLabel(raw: Record<string, unknown>): string {
  return (textOf(raw, "displayName") ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/gu, " ");
}

function weightOf(raw: Record<string, unknown>): number {
  const value = raw["@libre.graph.weight"];
  return typeof value === "number" && Number.isFinite(value) ? value : Number.MAX_SAFE_INTEGER;
}

function allowedActions(permissions: Record<string, unknown>[]): string[] {
  return permissions.flatMap((permission) => {
    const actions = permission.allowedResourceActions;
    return Array.isArray(actions)
      ? actions.filter((action): action is string => typeof action === "string")
      : [];
  });
}

/**
 * Die Berechtigungsbloecke, die fuer diese Art des Elements gelten.
 *
 * Es genuegt nicht, dass *ein* Block der Rolle irgendeine Art nennt: eine Rolle
 * mit einem Block fuer Ordner sagt nichts darueber, was sie an einer Datei
 * darf. Bewertet werden deshalb nur die Bloecke dieser Art. Ein Block ohne
 * Bedingung gilt fuer jede Art -- eine fehlende Angabe ist keine Aussage gegen
 * ihn.
 */
function permissionsForKind(
  permissions: Record<string, unknown>[],
  kind: OcisItemKind,
): Record<string, unknown>[] {
  const marker = CONDITION_MARKER[kind];
  return permissions.filter((permission) => {
    const condition = textOf(permission, "condition");
    return condition === null || condition.includes(marker);
  });
}

/**
 * Bestimmt die Rolle an ihrer Aktionsliste -- dem einen Merkmal der
 * Rollendefinition, das nicht von der Antwortsprache abhaengt.
 *
 * Lesen ist Pflicht: ohne Inhaltszugriff kann die Rolle weder das eine noch das
 * andere ("Can view (secure)" darf nicht herunterladen, "Can upload" nicht
 * lesen). Eine leere Aktionsliste ergibt deshalb keine Rolle -- sie sagt nichts
 * darueber, was die Rolle kann, und aus Schweigen eine Freigabe abzuleiten
 * waere die falsche Richtung.
 */
function kindOfActions(actions: string[]): ShareRoleKind | null {
  if (!hasAction(actions, READ_ACTIONS)) return null;
  if (hasAction(actions, MANAGER_ACTIONS)) return null;
  return hasAction(actions, WRITE_ACTIONS) ? "editor" : "viewer";
}

/**
 * Loest die Rollen-Kennungen fuer Viewer und Editor zur Laufzeit auf, fuer genau
 * eine Art von Element.
 *
 * Die Kennung selbst bleibt undurchsichtig -- sie wird weder zusammengesetzt
 * noch nach Teilzeichenketten durchsucht noch als Konstante hinterlegt.
 * Zugeordnet wird die Rolle an den Aktionen der Bloecke, die fuer diese Art
 * gelten; die Bezeichnung bestaetigt die Wahl nur.
 *
 * Je Art bleibt genau eine Kennung uebrig, und zwar unabhaengig von der
 * Reihenfolge der Antwort: eine bestaetigte Bezeichnung gewinnt, danach das
 * niedrigere Gewicht, danach die kleinere Kennung. Faende der Aufrufer mehrere,
 * muesste er sich auf die Reihenfolge verlassen -- die sichert der Dienst nicht
 * zu.
 *
 * Findet sich keine passende Rolle, ist die Liste leer und es wird nicht
 * geteilt. Eine falsche Rolle zu erteilen waere schlimmer als eine Freigabe, die
 * nicht zustande kommt.
 */
export async function resolveShareRoles(
  base: string,
  token: string,
  kind: OcisItemKind,
): Promise<OcisShareRole[]> {
  const body = await request<unknown>(
    base,
    token,
    "/graph/v1beta1/roleManagement/permissions/roleDefinitions",
  );
  const chosen = new Map<ShareRoleKind, { id: string; confirmed: boolean; weight: number }>();
  for (const entry of collectionEntries(body)) {
    const id = textOf(entry, "id");
    if (id === null) continue;

    const applicable = permissionsForKind(recordList(entry.rolePermissions), kind);
    const roleKind = kindOfActions(allowedActions(applicable));
    if (roleKind === null) continue;

    const confirmed = ROLE_KIND_BY_LABEL.get(normalizedLabel(entry)) === roleKind;
    const weight = weightOf(entry);
    const current = chosen.get(roleKind);
    const better =
      current === undefined ||
      (confirmed && !current.confirmed) ||
      (confirmed === current.confirmed &&
        (weight < current.weight || (weight === current.weight && id < current.id)));
    if (better) chosen.set(roleKind, { id, confirmed, weight });
  }
  return (["viewer", "editor"] as const).flatMap((roleKind) => {
    const found = chosen.get(roleKind);
    return found === undefined ? [] : [{ id: found.id, kind: roleKind }];
  });
}

/**
 * Space- und Element-Kennungen enthalten `$` und `!` und werden ueber
 * `ocis-paths` kodiert -- dieselbe Hilfsfunktion wie bei den WebDAV-Adressen,
 * damit es keine zweite Kodierung mit eigenen Luecken gibt.
 */
const itemPath = (driveId: string, itemId: string) =>
  `/graph/v1beta1/drives/${encodeSegment(driveId)}/items/${encodeSegment(itemId)}`;

/**
 * Nimmt eine Person in einen Space auf -- ueber die Space-Wurzel, nicht ueber
 * ein Element darunter.
 *
 * oCIS 8.2 weist `POST .../drives/{id}/items/{id}/invite` ab, wenn die
 * Wurzelkennung dieselbe ist wie die Space-Kennung (so liefert LibreGraph
 * `root.id` an `me/drives` und beim Anlegen). Derselbe Aufruf mit `/root/invite`
 * wird angenommen. Datei- und Ordnerfreigaben bleiben auf `inviteToItem`.
 */
export async function inviteToDriveRoot(
  base: string,
  token: string,
  driveId: string,
  recipientUserId: string,
  roleId: string,
): Promise<void> {
  await request<void>(
    base,
    token,
    `/graph/v1beta1/drives/${encodeSegment(driveId)}/root/invite`,
    {
      method: "POST",
      body: {
        recipients: [{ "@libre.graph.recipient.type": "user", objectId: recipientUserId }],
        roles: [roleId],
      },
    },
  );
}

/**
 * Erteilt eine Freigabe an genau eine Person mit genau einer Rolle.
 *
 * Fuer die Space-Wurzel ist das der falsche Weg -- siehe `inviteToDriveRoot`.
 * Entzogen wird eine Element-Freigabe ueber `removeItemPermission`.
 *
 * Empfaenger ist eine oCIS-Kennung, die der Aufrufer schon aufgeloest hat --
 * es gibt hier bewusst keinen Weg, ueber Mailadresse, Gruppe oder Suchbegriff
 * zu teilen. oCIS kennt keine Mandanten; die Grenze zieht die Aufrufstelle,
 * indem sie das Ziel im eigenen Mandanten nachweist, und dieses Modul bietet
 * keine Abkuerzung darum herum.
 */
export async function inviteToItem(
  base: string,
  token: string,
  driveId: string,
  itemId: string,
  recipientUserId: string,
  roleId: string,
): Promise<void> {
  await request<void>(base, token, `${itemPath(driveId, itemId)}/invite`, {
    method: "POST",
    body: {
      recipients: [{ "@libre.graph.recipient.type": "user", objectId: recipientUserId }],
      roles: [roleId],
    },
  });
}

export async function listItemPermissions(
  base: string,
  token: string,
  driveId: string,
  itemId: string,
): Promise<Array<{ id: string; userId: string | null; roleId: string | null }>> {
  const body = await request<unknown>(
    base,
    token,
    `${itemPath(driveId, itemId)}/permissions`,
  );
  const permissions: Array<{ id: string; userId: string | null; roleId: string | null }> = [];
  for (const entry of collectionEntries(body)) {
    const id = textOf(entry, "id");
    if (id === null) continue;
    const grantedTo = isRecord(entry.grantedToV2) ? entry.grantedToV2 : null;
    const user = grantedTo !== null && isRecord(grantedTo.user) ? grantedTo.user : null;
    const roles = Array.isArray(entry.roles) ? entry.roles : [];
    const roleId = roles.find((role): role is string => typeof role === "string" && role !== "");
    permissions.push({
      id,
      userId: user === null ? null : textOf(user, "id"),
      roleId: roleId ?? null,
    });
  }
  return permissions;
}

export async function removeItemPermission(
  base: string,
  token: string,
  driveId: string,
  itemId: string,
  permissionId: string,
): Promise<void> {
  await request<void>(
    base,
    token,
    `${itemPath(driveId, itemId)}/permissions/${encodeSegment(permissionId)}`,
    { method: "DELETE" },
  );
}

// --- Nur mit der Verwaltungsidentitaet ------------------------------------
//
// Diese drei Aufrufe brauchen die Rolle `ocisAdmin` und laufen deshalb ueber
// `withServiceToken`. Wer einen Space anlegt, wird sein Verwalter -- genau
// deshalb fasst diese Identitaet keine Dateiinhalte an, und genau deshalb gibt
// es in diesem Modul ueberhaupt keine Funktion, die Inhalte lesen oder
// schreiben koennte (Sicherheitsauflage 4).

/** Ein neu angelegter Space -- seine Wurzelkennung steht fest. */
export type OcisProjectDrive = OcisDrive & { rootId: string };

/**
 * Legt den Unternehmens-Space eines Mandanten an.
 *
 * Zurueck kommt neben der Space-Kennung die Kennung der Space-Wurzel. Sie ist
 * kein Beiwerk: der Space entsteht mit der Verwaltungsidentitaet als einzigem
 * Verwalter, und die fasst keine Dateiinhalte an (Sicherheitsauflage 4). Ohne
 * die Wurzel liesse sich niemand einladen, und der Space waere fuer alle leer.
 *
 * Eine Antwort ohne eine der beiden Kennungen wird deshalb abgewiesen statt
 * weitergegeben: sie wuerde in `files.tenant_spaces` einen Space festschreiben,
 * den niemand betreten kann.
 */
export async function createProjectDrive(
  base: string,
  serviceToken: string,
  name: string,
): Promise<OcisProjectDrive> {
  const body = await request<Record<string, unknown>>(base, serviceToken, "/graph/v1.0/drives", {
    method: "POST",
    body: { name, driveType: "project" },
  });
  const drive = isRecord(body) ? toDrive(body) : null;
  const rootId = drive?.rootId ?? null;
  if (drive === null || rootId === null) {
    throw new OcisRequestError(NO_STATUS, "ocis_unavailable");
  }
  return { ...drive, rootId };
}

/**
 * Sucht die oCIS-Kennung zu einem Nutzernamen (= Profil-Kennung).
 *
 * Mit dem Verwaltungstoken loest diese Suche **jeden** Nutzernamen auf, auch
 * einen aus einem fremden Mandanten: oCIS kennt keine Mandanten und fuehrt eine
 * flache Nutzerliste. Die Mandantenpruefung liegt beim Aufrufer -- er weist das
 * Ziel im eigenen Mandanten nach, bevor er hier fragt.
 *
 * oCIS 8.2 weist `$filter` an `/users` mit 501 (`unsupported filter`) ab.
 * Dieselbe Person erreicht `GET /users/{onPremisesSamAccountName}` -- 404
 * heisst, sie ist noch nicht angelegt, kein Ausfall.
 */
export async function findUserByUsername(
  base: string,
  serviceToken: string,
  username: string,
): Promise<string | null> {
  let body: unknown;
  try {
    body = await request<unknown>(
      base,
      serviceToken,
      `/graph/v1.0/users/${encodeSegment(username)}`,
    );
  } catch (error) {
    if (error instanceof OcisRequestError && error.code === "not_found") return null;
    throw error;
  }
  return isRecord(body) ? textOf(body, "id") : null;
}

/**
 * Macht eine Person in oCIS bekannt, bevor zum ersten Mal an sie freigegeben
 * wird.
 *
 * `onPremisesSamAccountName` ist die Profil-Kennung, also genau der Wert, den
 * die automatische Anlage bei der ersten eigenen Anmeldung erwarten wuerde --
 * so entsteht kein zweiter Datensatz. Der Anzeigename kommt aus dem ERP-Profil:
 * die Namensfelder in den Antworten von oCIS sind bei automatisch angelegten
 * Nutzern unbrauchbar.
 *
 * Schlaegt die Anlage fehl, wirft diese Funktion -- eine Freigabe wird dann gar
 * nicht erst erteilt.
 */
export async function createUser(
  base: string,
  serviceToken: string,
  input: { username: string; email: string; displayName: string },
): Promise<string> {
  const body = await request<Record<string, unknown>>(base, serviceToken, "/graph/v1.0/users", {
    method: "POST",
    body: {
      onPremisesSamAccountName: input.username,
      mail: input.email,
      displayName: input.displayName,
    },
  });
  const id = isRecord(body) ? textOf(body, "id") : null;
  if (id === null) throw new OcisRequestError(NO_STATUS, "ocis_unavailable");
  return id;
}
