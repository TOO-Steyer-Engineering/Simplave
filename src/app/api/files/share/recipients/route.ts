/**
 * Die Auswahlliste des Teilen-Dialogs: Kolleginnen des eigenen Mandanten.
 *
 * Gesucht wird in den **ERP-Daten mit der Sitzung der Person**, nicht in oCIS
 * mit der Verwaltungsidentitaet. Das ist keine Bequemlichkeit, sondern die
 * Grenze selbst: oCIS kennt keine Mandanten und fuehrt eine flache
 * Nutzerliste, eine Suche darin loeste also auch Personen fremder Mandanten
 * auf und diese Route waere ihr Adressbuch (Spec, "Grenzen").
 *
 * Zwei Klammern halten die Liste im Mandanten, und beide sind noetig:
 *
 * 1. Die Abfrage laeuft ueber die Sitzung, RLS begrenzt sie also ohnehin auf
 *    das, was die Person sehen darf.
 * 2. `filterShareRecipients` vergleicht danach den Mandanten **jeder Zeile**
 *    mit dem wirksamen Mandanten. Die Lesepolitik von `public.profiles` zeigt
 *    absichtlich mehr als den eigenen Mandanten -- sie schliesst Personen mit
 *    gemeinsamer Rolle ein --, und was hier durchkaeme, waere ein
 *    Freigabeziel.
 *
 * Der Mandant einer Person ist `profiles.tenant_id`. Dieselbe Spalte tragen
 * der Fremdschluessel von `files.user_identities` und die Regel "das
 * Freigabeziel liegt im selben Mandanten"; eine zweite Auffassung davon waere
 * eine Grenze, die an zwei Stellen anders verlaeuft.
 */
import { createClient } from "@/lib/database/server";
import { requireFilesAccess } from "@/lib/files/access.server";
import {
  assertCanShare,
  filesErrorResponse,
  filesJsonResponse,
} from "@/lib/files/route-support.server";
import { filterShareRecipients } from "@/lib/files/share-recipients";
import { FilesAccessError } from "@/lib/files/space-guard";

export const dynamic = "force-dynamic";

/**
 * Ein Fehler beim Lesen der Profile ist fuer die Person dasselbe wie ein nicht
 * erreichbarer Dienst: der Dialog geht nicht. Dieselbe Wahl wie beim Lesen der
 * Space-Zuordnung in `access.server.ts`.
 */
const DIRECTORY_UNAVAILABLE = "ocis_unavailable";

type ProfileRow = {
  id: string;
  tenant_id: string | null;
  display_name: string | null;
  email: string | null;
};

export async function GET() {
  try {
    const access = await requireFilesAccess();
    // Dieselbe Grenze wie beim Erteilen: wer nicht freigeben darf, braucht
    // auch die Namen der Kolleginnen nicht.
    assertCanShare(access);

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("id, tenant_id, display_name, email")
      .eq("tenant_id", access.tenantId);
    if (error) throw new FilesAccessError(DIRECTORY_UNAVAILABLE);

    const candidates = ((data ?? []) as ProfileRow[]).map((row) => ({
      id: row.id,
      tenantId: row.tenant_id ?? "",
      // Dieselbe Reihenfolge wie im Zugriffskontext: der Anzeigename aus dem
      // ERP-Profil, sonst die Mailadresse. Aus oCIS kommt hier nichts -- die
      // Namensfelder dort sind bei automatisch angelegten Nutzern unbrauchbar.
      displayName: row.display_name?.trim() || row.email?.trim() || "",
    }));

    return filesJsonResponse({ recipients: filterShareRecipients(candidates, access) });
  } catch (error) {
    return filesErrorResponse(error);
  }
}
