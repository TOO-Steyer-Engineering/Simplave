/**
 * Die Naht zwischen ERP-Sitzung und oCIS.
 *
 * Hier entsteht aus einer angemeldeten Person ein oCIS-Token, und hier liegt die
 * Trennung der beiden Identitaeten (Sicherheitsauflage 4). Sie ist keine
 * Hausregel, sondern folgt aus dem Rechtemodell: wer einen Space anlegt, wird
 * dessen Verwalter -- die Verwaltungsidentitaet duerfte danach alles darin
 * lesen. Zwei Dinge halten die Grenze:
 *
 * 1. Dieses Modul importiert **nur** `ocis-graph`. Weder `ocis-webdav` noch
 *    `ocis-tus` sind hier erreichbar, es gibt also keinen Aufruf, mit dem eine
 *    der beiden Identitaeten einen Dateiinhalt anfassen koennte.
 * 2. Die beiden Zugriffsfunktionen liefern **verschieden geformte** Kontexte:
 *    `withUserToken` gibt `token`, `withServiceToken` gibt `serviceToken`. Wer
 *    einen Inhaltsaufruf mit der Verwaltungsidentitaet fuehren will, muss den
 *    Namen ausdruecklich umschreiben -- versehentlich geht es nicht. Dieselbe
 *    Benennung wie in den Verwaltungsaufrufen von `ocis-graph`.
 *
 * Der private Signaturschluessel verlaesst dieses Modul nie: aus dem
 * `files`-Block der Laufzeitkonfiguration werden die Felder einzeln
 * herausgelesen (Sicherheitsauflage 7), und der Kontext, den ein Aufrufer
 * bekommt, traegt nur Adresse und Token. Fehlerpfade tragen ausschliesslich
 * einen Code, nie ein Token (Sicherheitsauflage 6).
 */
import "server-only";

import { createClient, createServiceRoleClient } from "@/lib/database/server";
import { hasPermission, PERMISSION_KEYS } from "@/lib/permissions/permission-checks";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";

import { getFilesConfig } from "./config-cache.server";
import {
  createProjectDrive,
  createUser,
  findUserByUsername,
  inviteToDriveRoot,
  listMyDrives,
  resolveShareRoles,
  type OcisDrive,
} from "./ocis-graph";
import {
  FILES_TOKEN_TTL_SECONDS,
  issueFilesAccessToken,
  type FilesSigningContext,
  type FilesTokenSubject,
} from "./oidc-tokens";
import { FilesAccessError } from "./space-guard";

export type FilesAccess = {
  profileId: string;
  tenantId: string;
  email: string;
  displayName: string;
  canWrite: boolean;
  canShare: boolean;
  canManage: boolean;
  /**
   * Projektmitglied ohne Rolle und ohne `files.read` (externer Mitarbeiter): sieht nur
   * Ordner, die ihm in oCIS freigegeben sind (eingehende Freigaben), nie den
   * Unternehmens-Space. `ensureTenantSpace` weist diesen Kontext ab.
   */
  shareOnly?: true;
};

/** Im Namen der angemeldeten Person. */
export type FilesUserContext = { base: string; token: string };

/**
 * Mit der Verwaltungsidentitaet -- ausschliesslich fuer Verwaltungsaufrufe.
 * Das Feld heisst nicht `token`, damit dieser Kontext nicht an die Stelle des
 * anderen passt (Sicherheitsauflage 4).
 */
export type FilesServiceContext = { base: string; serviceToken: string };

// --- Tokenverwaltung ------------------------------------------------------

/** Neu ausgestellt wird, sobald weniger als das uebrig ist. */
const TOKEN_REFRESH_MARGIN_SECONDS = 30;

/**
 * Ausgestellte Tokens je Person, im Arbeitsspeicher. Es gibt bewusst **keine**
 * Tabelle mit Nutzer-Geheimnissen -- das ist der wesentliche Gewinn gegenueber
 * dem verworfenen App-Token-Weg.
 */
const tokenCache = new Map<
  string,
  { token: string; expiresAtSeconds: number; signedBy: string }
>();

const SERVICE_CACHE_KEY = "service";
const userCacheKey = (profileId: string) => `user:${profileId}`;

/**
 * Kennzeichnet, unter welchem Schluessel und welchem Anbieter ein Token
 * entstanden ist -- ohne das Schluesselmaterial selbst. Wechselt eine der
 * Angaben, ist das gespeicherte Token wertlos: oCIS ordnet es ueber die `kid`
 * zu und vergleicht den Issuer byte-exakt.
 */
const signedBy = (ctx: FilesSigningContext) =>
  `${ctx.kid}\u0000${ctx.issuerUrl}\u0000${ctx.audience}`;

function cachedToken(key: string, subject: FilesTokenSubject, ctx: FilesSigningContext): string {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const identity = signedBy(ctx);

  // Abgelaufene Tokens werden nicht laenger gehalten als noetig: die kurze
  // Laufzeit ist die Gegenmassnahme gegen die fehlende Abmeldung in oCIS.
  for (const [cachedKey, entry] of tokenCache) {
    if (entry.expiresAtSeconds <= nowSeconds) tokenCache.delete(cachedKey);
  }

  const cached = tokenCache.get(key);
  if (
    cached &&
    cached.signedBy === identity &&
    cached.expiresAtSeconds - nowSeconds > TOKEN_REFRESH_MARGIN_SECONDS
  ) {
    return cached.token;
  }

  const token = issueFilesAccessToken(subject, ctx, nowSeconds);
  tokenCache.set(key, {
    token,
    expiresAtSeconds: nowSeconds + FILES_TOKEN_TTL_SECONDS,
    signedBy: identity,
  });
  return token;
}

/**
 * Waehlt die Felder aus dem `files`-Block einzeln aus.
 *
 * Fehlt eines, ist das Modul nicht eingerichtet und es wird kein Token
 * ausgestellt -- ein Token mit leerem Issuer oder ohne `kid` wuerde oCIS mit
 * 401 abweisen, ohne dass etwas im Protokoll den Grund nennt.
 */
async function requireSigningConfig(): Promise<{ base: string; signing: FilesSigningContext }> {
  const config = await getFilesConfig();
  const base = config?.externalUrl?.trim() ?? "";
  const issuerUrl = config?.issuerUrl?.trim() ?? "";
  const audience = config?.audience?.trim() ?? "";
  const privateKeyPem = config?.signingKeyPrivatePem ?? "";
  const kid = config?.signingKeyId?.trim() ?? "";
  if (
    base === "" ||
    issuerUrl === "" ||
    audience === "" ||
    privateKeyPem === "" ||
    kid === ""
  ) {
    throw new FilesAccessError("ocis_unavailable");
  }
  return { base, signing: { issuerUrl, audience, privateKeyPem, kid } };
}

export async function withUserToken<T>(
  access: FilesAccess,
  fn: (ctx: FilesUserContext) => Promise<T>,
): Promise<T> {
  const { base, signing } = await requireSigningConfig();
  const token = cachedToken(
    userCacheKey(access.profileId),
    {
      kind: "user",
      profileId: access.profileId,
      email: access.email,
      displayName: access.displayName,
    },
    signing,
  );
  return fn({ base, token });
}

/**
 * Nur fuer Verwaltungsaufrufe: Nutzer anlegen, den Unternehmens-Space anlegen,
 * jemanden zum Mitglied machen. **Nie** fuer Dateiinhalte.
 */
export async function withServiceToken<T>(
  fn: (ctx: FilesServiceContext) => Promise<T>,
): Promise<T> {
  const { base, signing } = await requireSigningConfig();
  const serviceToken = cachedToken(SERVICE_CACHE_KEY, { kind: "service" }, signing);
  return fn({ base, serviceToken });
}

// --- Zugriffskontext ------------------------------------------------------

type ProfileRow = { id: string; display_name: string | null; email: string | null };

/**
 * Der Zugriffskontext der angemeldeten Person.
 *
 * Die Reihenfolge folgt dem Plan: Sitzung, Mandant, Modulschalter, dann Rechte.
 * Ohne `files.read` gibt es keinen Kontext -- die drei uebrigen Rechte stehen
 * als Angabe darin, damit die Routen sie nicht einzeln nachfragen muessen.
 */
/**
 * Externes Projektmitglied: keine Rolle im Mandanten, aber Mitglied in mindestens
 * einem Projekt. Nur dann gibt es den Freigabe-Kontext ohne `files.read`.
 */
async function isProjectMemberWithoutRole(
  supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<boolean> {
  try {
    const [{ data: hasRole, error: roleError }, { data: memberProjects, error: memberError }] =
      await Promise.all([
        supabase.rpc("has_any_tenant_role"),
        supabase.rpc("my_member_project_ids"),
      ]);
    if (roleError || memberError) return false;
    return hasRole === false && Array.isArray(memberProjects) && memberProjects.length > 0;
  } catch {
    // Im Zweifel kein Zugang: dieselbe Abweisung wie ohne `files.read`.
    return false;
  }
}

export async function requireFilesAccess(
  options: { allowShareOnly?: boolean } = {},
): Promise<FilesAccess> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth?.user ?? null;
  if (!user) throw new FilesAccessError("auth");

  // Der wirksame Mandant, nicht `profiles.tenant_id`: die Lesepolitik von
  // `files.tenant_spaces` vergleicht mit `public.current_tenant_id()`. Wer hier
  // den Heimatmandanten nimmt, findet nach einem Firmenwechsel keine Zeile und
  // legte einen zweiten Unternehmens-Space an.
  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) throw new FilesAccessError("tenant");

  const { data: profileData } = await supabase
    .from("profiles")
    .select("id, display_name, email")
    .eq("id", user.id)
    .maybeSingle();
  const profile = profileData as ProfileRow | null;
  if (!profile) throw new FilesAccessError("tenant");

  // Die Mailadresse ist Pflicht: oCIS legt die Person daraus an
  // (PROXY_AUTOPROVISION_CLAIM_EMAIL). Ohne sie entstuende dort ein Konto ohne
  // Adresse -- und genau dieses Konto ist das Ziel jeder spaeteren Freigabe.
  const email = (user.email ?? profile.email ?? "").trim();
  if (email === "") throw new FilesAccessError("auth");

  const [canRead, canWrite, canShare, canManage] = await Promise.all([
    hasPermission(supabase, PERMISSION_KEYS.FILES_READ),
    hasPermission(supabase, PERMISSION_KEYS.FILES_WRITE),
    hasPermission(supabase, PERMISSION_KEYS.FILES_SHARE),
    hasPermission(supabase, PERMISSION_KEYS.FILES_MANAGE),
  ]);
  if (!canRead) {
    if (options.allowShareOnly && (await isProjectMemberWithoutRole(supabase))) {
      return {
        profileId: profile.id,
        tenantId,
        email,
        displayName: profile.display_name?.trim() || email,
        // Geschrieben wird nur in freigegebene Ordner; die oCIS-Rolle der Freigabe entscheidet.
        canWrite: true,
        canShare: false,
        canManage: false,
        shareOnly: true,
      };
    }
    throw new FilesAccessError("forbidden");
  }

  return {
    profileId: profile.id,
    tenantId,
    email,
    // Der Anzeigename kommt aus dem ERP-Profil: bei automatisch angelegten
    // Nutzern sind die Namensfelder der oCIS-Antworten unbrauchbar.
    displayName: profile.display_name?.trim() || email,
    canWrite,
    canShare,
    canManage,
  };
}

// --- Unternehmens-Space ---------------------------------------------------

/**
 * Der Name ist der einzige Anhaltspunkt, an dem ein bereits vorhandener
 * Unternehmens-Space wiedererkannt wird (siehe `ensureTenantSpace`). Er wird
 * deshalb aus der unveraenderlichen Mandanten-Kennung gebildet und nicht aus
 * dem Firmennamen -- der laesst sich umbenennen, und die Suche fand den Space
 * danach nicht mehr wieder. Angezeigt wird er nicht: die Oberflaeche beschriftet
 * den Bereich selbst.
 */
const companySpaceName = (tenantId: string) => `EasyERP Unternehmen ${tenantId}`;

/**
 * Ein Fehler beim Lesen oder Schreiben dieser Zuordnung ist fuer die Person
 * dasselbe wie ein nicht erreichbarer Dienst: das Modul geht nicht. Der Grund
 * kann auch in der eigenen Datenbank liegen -- etwa ein PostgREST, dem das
 * Schema `files` noch nicht bekannt ist.
 */
const STORAGE_UNAVAILABLE = "ocis_unavailable";

/**
 * Die eingetragene Kennung des Unternehmens-Space, oder `null`.
 *
 * Nach aussen getragen fuer die Wege, die den Unternehmens-Space nur
 * **erkennen** muessen, ohne ihn anzulegen -- etwa die Loeschroute, die seine
 * Wurzel eigens abweist (Sicherheitsauflage 5). `ensureTenantSpace` waere dort
 * falsch: es legt den Space bei Bedarf an, und das ist ein Seiteneffekt auf
 * einem Weg, der in einer Abweisung endet.
 */
export async function readTenantSpace(tenantId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .schema("files")
    .from("tenant_spaces")
    .select("drive_id")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) throw new FilesAccessError(STORAGE_UNAVAILABLE);
  const driveId = (data as { drive_id?: string } | null)?.drive_id ?? "";
  return driveId === "" ? null : driveId;
}

/**
 * Traegt die Zuordnung ein und liefert die Kennung, die danach gilt.
 *
 * Geschrieben wird ausschliesslich ueber den Service-Role-Client -- fuer
 * `authenticated` gibt es bewusst keine INSERT-Politik. Ein gleichzeitiger
 * zweiter Aufruf verliert dabei: `ignoreDuplicates` laesst seine Zeile fallen,
 * und gelesen wird danach die Zeile, die gewonnen hat. Sein Space bleibt in
 * oCIS als Waise zurueck, wird aber nie benutzt.
 */
async function recordTenantSpace(tenantId: string, driveId: string): Promise<string> {
  const service = await createServiceRoleClient();
  const { error } = await service
    .schema("files")
    .from("tenant_spaces")
    // tenant_id ausdruecklich: die Spalte ist hier der Primaerschluessel und
    // hat keinen Vorgabewert, und ein Vorgabewert aus der Sitzung waere ohne
    // Personensitzung ohnehin NULL.
    .upsert({ tenant_id: tenantId, drive_id: driveId }, { onConflict: "tenant_id", ignoreDuplicates: true });
  if (error) throw new FilesAccessError(STORAGE_UNAVAILABLE);

  const { data, error: readError } = await service
    .schema("files")
    .from("tenant_spaces")
    .select("drive_id")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (readError) throw new FilesAccessError(STORAGE_UNAVAILABLE);
  return (data as { drive_id?: string } | null)?.drive_id ?? driveId;
}

/**
 * Macht die Person zum Mitglied des Space.
 *
 * Eingeladen wird auf die Space-Wurzel -- das ist der von oCIS vorgesehene Weg,
 * jemanden Mitglied werden zu lassen. Die Rolle wird zur Laufzeit aufgeloest,
 * fuer die Art `root`; ohne Editor-Rolle wird nicht eingeladen, denn ein
 * Unternehmens-Space, in dem niemand ablegen darf, waere keine Ablage.
 *
 * Die oCIS-Kennung der Person muss dabei erst entstehen: ihr eigener Zugriff
 * legt sie an, und der kann noch nicht stattgefunden haben. `username` ist die
 * Profil-Kennung -- genau der Wert, den die automatische Anlage spaeter
 * erwartet, es entsteht also kein zweiter Datensatz.
 */
async function addSpaceMember(
  ctx: FilesServiceContext,
  space: { driveId: string; rootId: string },
  access: FilesAccess,
): Promise<void> {
  const roles = await resolveShareRoles(ctx.base, ctx.serviceToken, "root");
  const editor = roles.find((role) => role.kind === "editor");
  if (!editor) throw new FilesAccessError("ocis_unavailable");

  const existing = await findUserByUsername(ctx.base, ctx.serviceToken, access.profileId);
  const recipient =
    existing ??
    (await createUser(ctx.base, ctx.serviceToken, {
      username: access.profileId,
      email: access.email,
      displayName: access.displayName,
    }));

  await inviteToDriveRoot(ctx.base, ctx.serviceToken, space.driveId, recipient, editor.id);
}

/**
 * Ist die Person schon Mitglied des Space?
 *
 * Die Antwort steht in ihrer **eigenen** Space-Liste: ein Projekt-Space
 * erscheint darin genau dann, wenn sie ein Recht auf dessen Wurzel hat. Genau
 * das ist die Mitgliedschaft, und genau daran haengt, ob der Bereich fuer sie
 * Inhalt hat. Gefragt wird deshalb mit ihrem Token und nicht mit dem der
 * Verwaltungsidentitaet -- in deren Liste steht der Space immer, die Antwort
 * waere also fuer jede Person „ja".
 *
 * Es gibt bewusst keine ERP-Spalte „ist Mitglied": die Mitgliedschaft lebt in
 * oCIS und kann dort auch entzogen werden. Eine zweite Buchhaltung darueber
 * wuerde irgendwann von der ersten abweichen, und dann waere unklar, welche
 * gilt.
 *
 * `known` ist die bereits geholte Liste. Wer sie mitgibt, muss sie mit dem
 * Token **der Person** geholt haben -- die Liste der Verwaltungsidentitaet
 * enthaelt den Unternehmens-Space immer und ergaebe fuer jede Person „ist
 * Mitglied". Ohne Angabe wird sie hier geholt, und dann sicher richtig.
 */
async function isSpaceMember(
  access: FilesAccess,
  driveId: string,
  known?: OcisDrive[],
): Promise<boolean> {
  const drives =
    known ?? (await withUserToken(access, (ctx) => listMyDrives(ctx.base, ctx.token)));
  return drives.some((drive) => drive.id === driveId);
}

/**
 * Die Wurzelkennung eines vorhandenen Space, oder ein lauter Fehler.
 *
 * `createProjectDrive` weist eine Antwort ohne Wurzelkennung ab, statt einen
 * Space festzuschreiben, den niemand betreten kann. Fehlt sie an einem
 * vorhandenen Space, ist das dieselbe Lage: das Einladen hier stillschweigend
 * auszulassen hiesse, eine Person mit leerem Bereich zurueckzulassen und ihr
 * beim naechsten Oeffnen wieder nicht zu helfen -- der Fehler, den dieser Weg
 * gerade behebt.
 */
function requireRootId(rootId: string | null): string {
  if (rootId === null) throw new FilesAccessError(STORAGE_UNAVAILABLE);
  return rootId;
}

/**
 * Liefert die Kennung des Unternehmens-Space, legt ihn beim ersten Mal an und
 * macht die aufrufende Person zum Mitglied.
 *
 * Verlangt `files.manage` **nicht**: der Space entsteht beim ersten Oeffnen des
 * Moduls im Mandanten, und das kann jede Person mit `files.read` sein. Das
 * Recht ist fuer das Verwalten des Space da, nicht fuer sein Vorhandensein.
 *
 * Die eingetragene Kennung beendet den Aufruf nur, wenn die Person auch schon
 * Mitglied ist. Die Spec verlangt ausdruecklich, dass **alle weiteren Personen
 * des Mandanten bei ihrem ersten Oeffnen als Mitglied ergaenzt** werden; die
 * Zeile in `files.tenant_spaces` gehoert aber dem Mandanten und sagt ueber die
 * einzelne Person nichts.
 *
 * Gesucht wird mit der Verwaltungsidentitaet -- sie ist Verwalterin jedes von
 * ihr angelegten Space und sieht ihn deshalb in ihrer eigenen Liste, samt der
 * Wurzelkennung, auf die eingeladen wird. Ohne Zeile entscheidet der Name:
 * `createProjectDrive` scheitert laut, wenn oCIS keine Wurzelkennung liefert,
 * und der Space kann dann in oCIS bestehen, ohne dass eine Zeile davon weiss --
 * ohne diese Suche entstuende beim zweiten Versuch ein zweiter Space.
 *
 * `myDrives` ist die Space-Liste der Person, sofern die aufrufende Stelle sie
 * ohnehin schon geholt hat. Die Bereichsliste braucht genau dieselbe Liste; ohne
 * diesen Weg waere jedes Oeffnen des Moduls zwei Mal `me/drives`. Die Angabe
 * ersetzt nur die Frage nach der Mitgliedschaft -- alles Weitere laeuft
 * unveraendert.
 */
export async function ensureTenantSpace(
  access: FilesAccess,
  myDrives?: OcisDrive[],
): Promise<string> {
  // Externe Projektmitglieder werden nie Mitglied des Unternehmens-Space.
  if (access.shareOnly) throw new FilesAccessError("forbidden");
  const known = await readTenantSpace(access.tenantId);
  if (known !== null && (await isSpaceMember(access, known, myDrives))) return known;

  const name = companySpaceName(access.tenantId);
  const driveId = await withServiceToken(async (ctx) => {
    const drives = await listMyDrives(ctx.base, ctx.serviceToken);
    const found = drives.find((drive) =>
      known === null ? drive.name === name : drive.id === known,
    );
    if (found) {
      await addSpaceMember(ctx, { driveId: found.id, rootId: requireRootId(found.rootId) }, access);
      return found.id;
    }
    // Die eingetragene Kennung zeigt auf einen Space, den die
    // Verwaltungsidentitaet nicht (mehr) sieht. Einen zweiten anzulegen wuerde
    // die Zeile und oCIS dauerhaft auseinanderlaufen lassen: der `upsert` unten
    // laesst die alte Zeile stehen, und eingeladen waere die Person in den
    // neuen. Lieber laut scheitern.
    if (known !== null) throw new FilesAccessError(STORAGE_UNAVAILABLE);

    // Erst anlegen und einladen, dann eintragen: bliebe das Einladen nach dem
    // Eintrag stecken, faende der naechste Aufruf die Zeile und liesse das
    // Einladen aus -- der Space haette dann dauerhaft kein Mitglied.
    const created = await createProjectDrive(ctx.base, ctx.serviceToken, name);
    await addSpaceMember(ctx, { driveId: created.id, rootId: created.rootId }, access);
    return created.id;
  });

  // Gab es die Zeile, ist `driveId` genau ihre Kennung -- zu schreiben ist dann
  // nichts, ergaenzt wurde nur die Mitgliedschaft.
  return known ?? recordTenantSpace(access.tenantId, driveId);
}
