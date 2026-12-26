/**
 * Die Zuordnung zwischen einem ERP-Profil und seinem oCIS-Nutzer.
 *
 * Die Teilen-Route hat drei Verben -- auflisten, erteilen, entziehen --, und
 * keines davon handelt von dieser Frage. Sie liegt quer dazu: wer ist die
 * Zielperson (ERP-Sicht), welchen Nutzer hat sie in oCIS, und welchen Namen
 * traegt eine oCIS-Kennung, die auf einer bestehenden Freigabe steht. Als
 * eigenes Modul steht sie einmal da statt zwischen den Verben verteilt.
 *
 * Vor allem aber liegt die **Mandantenklammer** damit an einer Stelle. Sie
 * kommt hier dreimal vor und meint jedes Mal dasselbe: oCIS kennt keine
 * Mandanten (Spec, "Grenzen"), also zieht EasyERP die Grenze, und zwar auf
 * jedem Weg, der von einer oCIS-Kennung zu einer Person fuehrt oder zurueck.
 *
 * - `requireRecipient` prueft das Ziel einer neuen Freigabe.
 * - `namesByOcisUserId` nennt zu bestehenden Freigaben zuerst Namen des
 *   eigenen Mandanten. Fehlt die Zuordnung dort -- persoenlicher Space nach
 *   einem Firmenwechsel, Freigabe die ein anderer Client erteilt hat --, wird
 *   der Name ueber den Service-Role-Client nachgezogen. Neu erteilen ueber die
 *   Grenze bleibt verboten; eine schon bestehende Freigabe ohne Namen waere
 *   eine Entziehen-Zeile, die nicht sagt, wem das Recht gehoert.
 * - `rememberIdentity` schreibt den Mandanten in die Zeile, damit der
 *   zusammengesetzte Fremdschluessel die Grenze auch in der Datenbank haelt.
 */
import "server-only";

import { createClient, createServiceRoleClient } from "@/lib/database/server";
import { withServiceToken, type FilesAccess } from "@/lib/files/access.server";
import { createUser, findUserByUsername } from "@/lib/files/ocis-graph";
import { isShareRecipientAllowed } from "@/lib/files/share-recipients";
import { FilesAccessError } from "@/lib/files/space-guard";

/** Wie in `access.server.ts`: eine unerreichbare Datenbank ist ein Ausfall. */
const DIRECTORY_UNAVAILABLE = "ocis_unavailable";

/** Die Zielperson, wie die ERP-Daten sie beschreiben. */
export type FilesShareRecipientProfile = { id: string; displayName: string; email: string };

/**
 * Weist die Zielperson im eigenen Mandanten nach -- serverseitig, bevor ein
 * Aufruf an oCIS rausgeht.
 *
 * Ein Profil aus einem fremden Mandanten und ein Profil, das es nicht gibt,
 * ergeben denselben Code. Ein eigener fuer den fremden Mandanten waere ein
 * Unterschied, an dem sich Kennungen durchprobieren liessen -- dieselbe
 * Haltung wie bei der Space-Pruefung.
 *
 * Zwei Klammern liegen darum: die Lesepolitik von `public.profiles` und der
 * Vergleich hier. Die Politik allein genuegt nicht, denn sie zeigt
 * absichtlich auch Personen mit gemeinsamer Rolle.
 */
export async function requireRecipient(
  access: FilesAccess,
  profileId: string,
): Promise<FilesShareRecipientProfile> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, tenant_id, display_name, email")
    .eq("id", profileId)
    .maybeSingle();
  if (error) throw new FilesAccessError(DIRECTORY_UNAVAILABLE);

  const row = data as {
    id: string;
    tenant_id: string | null;
    display_name: string | null;
    email: string | null;
  } | null;
  if (row === null) throw new FilesAccessError("share_cross_tenant");
  if (!isShareRecipientAllowed({ id: row.id, tenantId: row.tenant_id ?? "" }, access)) {
    throw new FilesAccessError("share_cross_tenant");
  }

  const email = row.email?.trim() ?? "";
  return { id: row.id, displayName: row.display_name?.trim() || email, email };
}

/**
 * Die oCIS-Kennung der Zielperson -- gesucht, notfalls angelegt.
 *
 * Gefragt wird jedes Mal neu und nicht im Zwischenspeicher: eine veraltete
 * Zeile wuerde die Freigabe an eine Kennung schicken, die es in oCIS nicht
 * mehr gibt oder die inzwischen jemand anderem gehoert. Der Zwischenspeicher
 * traegt die Gegenrichtung (Kennung zu Name) und spart den Abruf dort, wo er
 * sonst bei jedem Oeffnen des Dialogs anfiele.
 *
 * Angelegt wird mit der Verwaltungsidentitaet, weil das Anlegen von Nutzern
 * `ocisAdmin` verlangt. Sie fasst dabei keinen Dateiinhalt an, und die
 * Freigabe selbst erteilt sie nicht (Sicherheitsauflage 4).
 */
export async function recipientOcisId(recipient: FilesShareRecipientProfile): Promise<string> {
  return withServiceToken(async (ctx) => {
    const found = await findUserByUsername(ctx.base, ctx.serviceToken, recipient.id);
    if (found !== null) return found;
    // Ohne Mailadresse entstuende in oCIS ein Konto ohne Adresse -- genau das
    // Konto, das jede spaetere Freigabe treffen soll. Lieber nicht anlegen.
    if (recipient.email === "") throw new FilesAccessError(DIRECTORY_UNAVAILABLE);
    return createUser(ctx.base, ctx.serviceToken, {
      username: recipient.id,
      email: recipient.email,
      displayName: recipient.displayName,
    });
  });
}

/**
 * Die oCIS-Kennung der angemeldeten Person -- nur gesucht, nicht angelegt.
 *
 * oCIS listet den Eigentuemer eines Elements unter den Berechtigungen.
 * Diese Kennung filtert ihn aus der Freigabeliste, bevor ein Name dazu
 * gesucht wird: sich selbst einzuladen ist keine Freigabe.
 */
export async function actorOcisId(access: FilesAccess): Promise<string | null> {
  return withServiceToken((ctx) => findUserByUsername(ctx.base, ctx.serviceToken, access.profileId));
}

/**
 * Merkt sich die Zuordnung Profil zu oCIS-Kennung.
 *
 * Der Eintrag ist ein Zwischenspeicher und keine Quelle: geht er verloren,
 * heilt sich das beim naechsten Erteilen. Ein Fehlschlag darf deshalb die
 * bereits erteilte Freigabe nicht zu einem Fehler machen -- sie besteht in
 * oCIS, und eine Fehlermeldung wuerde zum erneuten Versuch einladen.
 *
 * `tenant_id` wird ausdruecklich mitgegeben: der Vorgabewert der Spalte kommt
 * aus der Sitzung, und der Service-Role-Client hat keine. Der zusammengesetzte
 * Fremdschluessel auf `public.profiles(id, tenant_id)` weist die Zeile ab,
 * wenn Profil und Mandant nicht zusammengehoeren -- die Mandantengrenze steht
 * damit auch noch in der Datenbank.
 */
export async function rememberIdentity(
  access: FilesAccess,
  profileId: string,
  ocisUserId: string,
): Promise<void> {
  try {
    const service = await createServiceRoleClient();
    const { error } = await service
      .schema("files")
      .from("user_identities")
      .upsert(
        { profile_id: profileId, tenant_id: access.tenantId, ocis_user_id: ocisUserId },
        { onConflict: "profile_id" },
      );
    if (error) throw error;
  } catch {
    // Ohne Wortlaut: an einem Datenbankfehler haengt die Anfrage, und die
    // traegt Werte aus der Zeile (Sicherheitsauflage 6).
    console.warn(
      "[files] Die oCIS-Kennung der Zielperson liess sich nicht zwischenspeichern; " +
        "die Freigabe wurde erteilt.",
    );
  }
}

/**
 * Namen zu oCIS-Kennungen, ueber den Zwischenspeicher und die ERP-Profile.
 *
 * Zuerst die Sitzung und der eigene Mandant -- das ist der Normalfall und
 * braucht keinen Service-Role-Client. Was danach noch ohne Namen ist, wird
 * ohne Mandantenfilter nachgezogen: der Verwalter einer bestehenden Freigabe
 * muss die Person sehen, auch nach einem Firmenwechsel im persoenlichen Space.
 * Neu erteilen an einen fremden Mandanten bleibt `requireRecipient` untersagt.
 */
export async function namesByOcisUserId(
  access: FilesAccess,
  ocisUserIds: string[],
): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  if (ocisUserIds.length === 0) return names;

  const supabase = await createClient();
  await fillNames(supabase, ocisUserIds, names, access.tenantId);

  const missing = ocisUserIds.filter((id) => (names.get(id) ?? "") === "");
  if (missing.length === 0) return names;

  const service = await createServiceRoleClient();
  await fillNames(service, missing, names, null);
  return names;
}

async function fillNames(
  client: Awaited<ReturnType<typeof createClient>> | Awaited<ReturnType<typeof createServiceRoleClient>>,
  ocisUserIds: string[],
  names: Map<string, string>,
  tenantId: string | null,
): Promise<void> {
  let identityQuery = client
    .schema("files")
    .from("user_identities")
    .select("profile_id, ocis_user_id")
    .in("ocis_user_id", ocisUserIds);
  if (tenantId !== null) identityQuery = identityQuery.eq("tenant_id", tenantId);
  const { data: identityData, error: identityError } = (await identityQuery) as {
    data: Array<{ profile_id: string; ocis_user_id: string }> | null;
    error: { message?: string } | null;
  };
  if (identityError) throw new FilesAccessError(DIRECTORY_UNAVAILABLE);

  const identities = identityData ?? [];
  if (identities.length === 0) return;

  let profileQuery = client
    .from("profiles")
    .select("id, display_name, email")
    .in(
      "id",
      identities.map((identity) => identity.profile_id),
    );
  if (tenantId !== null) profileQuery = profileQuery.eq("tenant_id", tenantId);
  const { data: profileData, error: profileError } = (await profileQuery) as {
    data: Array<{ id: string; display_name: string | null; email: string | null }> | null;
    error: { message?: string } | null;
  };
  if (profileError) throw new FilesAccessError(DIRECTORY_UNAVAILABLE);

  const labels = new Map<string, string>();
  for (const raw of profileData ?? []) {
    labels.set(raw.id, raw.display_name?.trim() || raw.email?.trim() || "");
  }
  for (const identity of identities) {
    const label = labels.get(identity.profile_id);
    if (label) names.set(identity.ocis_user_id, label);
  }
}
