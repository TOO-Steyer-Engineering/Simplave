/**
 * Freigaben einer Datei oder eines Ordners: auflisten, erteilen, entziehen.
 *
 * Das ist die Stelle des Moduls, an der ein Fehler Inhalte an Unbefugte gibt.
 * Fuenf Punkte tragen sie, und keiner davon ist Beiwerk:
 *
 * 1. **Keine Freigabe ueber Mandantengrenzen** (Spec, "Teilen", Regel 1). oCIS
 *    kennt keine Mandanten; die Grenze zieht allein Simplave. Geprueft wird
 *    serverseitig gegen die ERP-Daten -- die Auswahlliste des Dialogs filtert
 *    dieselbe Regel, aber sie ist Bequemlichkeit und kein Nachweis.
 * 2. **Freigeben braucht `files.share`.** Schreiben aendert Inhalt, Freigeben
 *    aendert, wer den Inhalt ueberhaupt sieht -- deshalb ein eigenes Recht,
 *    und deshalb genuegt `files.write` hier nicht.
 * 3. **Die Rollenaufloesung bekommt die tatsaechliche Art des Elements.** oCIS
 *    fuehrt fuer Dateien, Ordner und Space-Wurzeln getrennte Rollen mit
 *    gleicher Bezeichnung. Die Art wird deshalb am Elternordner nachgesehen und
 *    nicht dem Browser abgenommen -- derselbe Abruf liefert die
 *    Element-Kennung, die zum Einladen ohnehin gebraucht wird.
 * 4. **Die Verwaltungsidentitaet legt hoechstens den Nutzer an, sie teilt
 *    nicht** (Sicherheitsauflage 4). Die Freigabe selbst laeuft mit dem Token
 *    der freigebenden Person; die Anlage steht in `share-identities.server.ts`.
 * 5. **Die Space-Wurzel ist kein Ziel.** Der leere Pfad wird in allen drei
 *    Verben abgewiesen: auf die Wurzel einzuladen macht jemanden zum Mitglied
 *    des Space und ist damit Space-Verwaltung (`files.manage`), nicht Teilen.
 *
 * Adressiert wird nach der Regel des Moduls: `GET` und `DELETE` nennen
 * `driveId` und `path` in der Abfragezeichenkette, `POST` im JSON-Koerper --
 * gelesen und geprueft von `route-support.server.ts`. Nur was darueber
 * hinausgeht (die Zielperson und ihre Rolle beim Erteilen, die Kennung der
 * Berechtigung beim Entziehen) kommt daneben dazu.
 *
 * Wer eine Person ist -- ERP-Profil, oCIS-Nutzer, Name zu einer Kennung --,
 * steht nicht hier, sondern in `share-identities.server.ts`. Diese Frage liegt
 * quer zu den drei Verben, und die Mandantengrenze der Namensaufloesung liegt
 * dort damit an einer Stelle statt zwischen ihnen verteilt.
 */
import {
  requireFilesAccess,
  type FilesAccess,
  type FilesUserContext,
} from "@/lib/files/access.server";
import {
  inviteToItem,
  listItemPermissions,
  removeItemPermission,
  resolveShareRoles,
  type OcisItemKind,
  type OcisShareRole,
} from "@/lib/files/ocis-graph";
import { FilesPathError, parentPathOf } from "@/lib/files/ocis-paths";
import { listFolder } from "@/lib/files/ocis-webdav";
import {
  assertCanShare,
  filesErrorResponse,
  filesJsonResponse,
  readBodyTarget,
  readEntryTarget,
  withCheckedTarget,
} from "@/lib/files/route-support.server";
import {
  actorOcisId,
  namesByOcisUserId,
  recipientOcisId,
  rememberIdentity,
  requireRecipient,
} from "@/lib/files/share-identities.server";
import { notifyFilesItemShared } from "@/lib/notifications/notify-files-item-shared";
import { FilesAccessError } from "@/lib/files/space-guard";

export const dynamic = "force-dynamic";

/** Wie in `access.server.ts`: eine unerreichbare Datenbank ist ein Ausfall. */
const DIRECTORY_UNAVAILABLE = "ocis_unavailable";

/**
 * Eine Angabe der Anfrage ist unbrauchbar.
 *
 * `invalid_name` und kein eigener Code: dieselbe Klasse Fehler, dieselbe
 * Antwort (400). Erreichbar ist der Fall ohnehin nur mit einer von Hand
 * gebauten Anfrage -- der Dialog vergibt genau die zwei Rollen unten --, es
 * gibt also keine Oberflaeche, der die genauere Auskunft nuetzte.
 */
const INVALID_INPUT = "invalid_name";

/** Die beiden Rollen, die diese Oberflaeche vergibt (Spec, "Teilen-Dialog"). */
const SHARE_ROLES = ["viewer", "editor"] as const;

type ShareRole = (typeof SHARE_ROLES)[number];

/** Das Element, auf das eingeladen wird -- Kennung und Art. */
type ShareItem = { itemId: string; kind: OcisItemKind };

/**
 * Eine Freigabe, wie der Dialog sie zeigt.
 *
 * `role` ist `null`, wenn die Rolle keine der beiden ist, die dieses Modul
 * vergibt -- etwa eine, die ein anderer Client erteilt hat. Weggelassen wird
 * so eine Freigabe nicht: sie besteht, und der Dialog ist die Stelle, an der
 * man sie entzieht.
 */
type ShareView = { permissionId: string; displayName: string; role: ShareRole | null };

/** Wie im Notizen-Modul: eine Kennung wird auf ihre Form geprueft, bevor gefragt wird. */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

// --- Das Element hinter dem Pfad -----------------------------------------

/**
 * Element-Kennung und Art zum angefragten Pfad.
 *
 * Beides steht im Inhalt des **Elternordners**: ein PROPFIND mit `Depth: 1`
 * auf das Element selbst laesst genau diesen Eintrag als "der angefragte
 * Ordner" heraus. Der Umweg ist deshalb keiner -- und er ist der Grund, warum
 * die Art des Elements nicht aus der Anfrage kommen muss: der Abruf, der die
 * Kennung liefert, sagt auch, ob es ein Ordner ist.
 *
 * Ein Eintrag ohne Kennung ist kein "gibt es nicht": das Element ist da,
 * aber die Antwort laesst die angefragte Eigenschaft aus. Das ist eine
 * unbrauchbare Antwort des Dienstes und keine Auskunft ueber den Pfad.
 */
async function readItem(
  ctx: FilesUserContext,
  driveId: string,
  path: string,
): Promise<ShareItem> {
  const entries = await listFolder(ctx.base, ctx.token, driveId, parentPathOf(path));
  const found = entries.find((entry) => entry.path === path);
  if (found === undefined) throw new FilesAccessError("not_found");
  if (found.itemId === null) throw new FilesAccessError(DIRECTORY_UNAVAILABLE);
  return { itemId: found.itemId, kind: found.isFolder ? "folder" : "file" };
}

// --- Die Angaben der Anfrage ---------------------------------------------

/**
 * Zielperson und Rolle aus dem Koerper, den `readBodyTarget` schon gelesen hat.
 *
 * Die Rolle wird gegen die beiden bekannten Werte abgeglichen und nicht
 * uebernommen: was hier durchkaeme, waere ein Wert, den die Rollenaufloesung
 * nicht kennt, und die Freigabe scheiterte erst an oCIS.
 */
function grantInputOf(body: Record<string, unknown>): { profileId: string; role: ShareRole } {
  const profileId = typeof body.profileId === "string" ? body.profileId.trim() : "";
  const role = SHARE_ROLES.find((candidate) => candidate === body.role);
  if (role === undefined) throw new FilesAccessError(INVALID_INPUT);
  // Eine Kennung, die keine ist, wird nicht zur Abfrage: sonst entschiede die
  // Datenbank ueber die Antwort und ein Tippfehler ergaebe einen Ausfall statt
  // einer Abweisung.
  if (!UUID_RE.test(profileId)) throw new FilesAccessError("share_cross_tenant");
  return { profileId, role };
}

// --- Die Liste der bestehenden Freigaben ---------------------------------

/**
 * Macht aus den Berechtigungen eines Elements die Liste des Dialogs.
 *
 * Berechtigungen ohne Person fallen heraus: oeffentliche Links und Freigaben
 * an Gruppen sind nicht Teil von v1. Die eigene Berechtigung ebenfalls: oCIS
 * listet den Eigentuemer mit, und sich selbst einzuladen ist keine Freigabe.
 * Eine Zeile ohne Namen mit einer Entziehen-Schaltflaeche waere eine Einladung,
 * etwas zu loeschen, das dieser Dialog nicht beschreibt -- deshalb werden
 * Namen fehlender Zuordnungen nachgezogen, statt die Zeile leer zu lassen.
 */
async function describeShares(
  access: FilesAccess,
  permissions: Array<{ id: string; userId: string | null; roleId: string | null }>,
  roles: OcisShareRole[],
): Promise<ShareView[]> {
  const ownOcisId = await actorOcisId(access);
  const granted = permissions.filter(
    (permission): permission is { id: string; userId: string; roleId: string | null } =>
      permission.userId !== null && permission.userId !== ownOcisId,
  );
  const names = await namesByOcisUserId(access, [
    ...new Set(granted.map((entry) => entry.userId)),
  ]);
  const kindByRoleId = new Map(roles.map((role) => [role.id, role.kind]));

  return granted.map((permission) => ({
    permissionId: permission.id,
    displayName: names.get(permission.userId) ?? "",
    role: permission.roleId === null ? null : kindByRoleId.get(permission.roleId) ?? null,
  }));
}

// --- Routen ---------------------------------------------------------------

export async function GET(request: Request) {
  try {
    const access = await requireFilesAccess();
    assertCanShare(access);
    const { driveId, path } = readEntryTarget(request);

    const { permissions, roles } = await withCheckedTarget(access, { driveId, path }, async (ctx) => {
      const item = await readItem(ctx, driveId, path);
      const [permissions, roles] = await Promise.all([
        listItemPermissions(ctx.base, ctx.token, driveId, item.itemId),
        resolveShareRoles(ctx.base, ctx.token, item.kind),
      ]);
      return { permissions, roles };
    });

    return filesJsonResponse({ shares: await describeShares(access, permissions, roles) });
  } catch (error) {
    return filesErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const access = await requireFilesAccess();
    assertCanShare(access);
    const { driveId, path, body } = await readBodyTarget(request);
    // `readBodyTarget` laesst den leeren Pfad zu -- fuer das Anlegen eines
    // Ordners ist er gueltig. Hier meint er die Space-Wurzel, und auf sie
    // einzuladen ist Space-Verwaltung (Sicherheitsauflage 5).
    if (path === "") throw new FilesPathError("invalid_path");
    const { profileId, role } = grantInputOf(body);
    // Vor jedem Aufruf an oCIS: die Mandantengrenze ist eine Aussage der
    // ERP-Daten, und eine Freigabe ueber sie hinweg soll nicht erst am
    // Freigabe-Aufruf scheitern (Spec, "Fehlerverhalten").
    const recipient = await requireRecipient(access, profileId);

    await withCheckedTarget(access, { driveId, path }, async (ctx) => {
      const item = await readItem(ctx, driveId, path);
      const roles = await resolveShareRoles(ctx.base, ctx.token, item.kind);
      const chosen = roles.find((candidate) => candidate.kind === role);
      // Keine Rolle heisst: nicht teilen. Eine falsche zu erteilen waere
      // schlimmer als eine Freigabe, die nicht zustande kommt.
      if (chosen === undefined) throw new FilesAccessError(DIRECTORY_UNAVAILABLE);

      const ocisUserId = await recipientOcisId(recipient);
      // Mit dem Token der freigebenden Person, nicht mit dem der Verwaltung.
      await inviteToItem(ctx.base, ctx.token, driveId, item.itemId, ocisUserId, chosen.id);
      await rememberIdentity(access, recipient.id, ocisUserId);
    });

    await notifyFilesItemShared({
      tenantId: access.tenantId,
      actorUserId: access.profileId,
      recipientUserId: recipient.id,
      driveId,
      path,
    });

    return filesJsonResponse({ ok: true });
  } catch (error) {
    return filesErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const access = await requireFilesAccess();
    assertCanShare(access);
    const { driveId, path } = readEntryTarget(request);
    const permissionId = (new URL(request.url).searchParams.get("permissionId") ?? "").trim();
    // Dieselbe Wahl wie bei der fehlenden Space-Kennung: fehlend und fremd
    // ergeben denselben Code.
    if (permissionId === "") throw new FilesAccessError("not_found");

    await withCheckedTarget(access, { driveId, path }, async (ctx) => {
      const item = await readItem(ctx, driveId, path);
      await removeItemPermission(ctx.base, ctx.token, driveId, item.itemId, permissionId);
    });

    return filesJsonResponse({ ok: true });
  } catch (error) {
    return filesErrorResponse(error);
  }
}
