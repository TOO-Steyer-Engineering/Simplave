/**
 * Die Bereiche der Dateiablage: Persoenlich, Unternehmen, Vorgänge, Geteilt
 * mit mir, Meine Freigaben. Vorgänge und Meine Freigaben sind keine
 * oCIS-Spaces -- die Kennungen dürfen nie an WebDAV.
 *
 * Die Reihenfolge liegt fest (Spec, "Spaces") und wird hier gebaut, nicht
 * sortiert -- sie ist eine Aussage ueber die Bedeutung der Bereiche und nicht
 * ueber ihre Namen.
 *
 * Zwei Dinge sind an dieser Route bemerkenswert:
 *
 * 1. **Die Space-Liste wird einmal geholt und zweimal gebraucht.** Der
 *    persoenliche Bereich steht darin, und die Bereitstellung des
 *    Unternehmens-Space liest daran die Mitgliedschaft ab. Ein zweiter Abruf
 *    waere ein zweiter Weg zu oCIS bei jedem Oeffnen des Moduls.
 * 2. **Beschriftet wird aus dem i18n-Zweig, nicht aus oCIS.** Der Name des
 *    Unternehmens-Space traegt die Mandanten-Kennung -- er ist der
 *    Wiedererkennungsschluessel der Bereitstellung und gehoert nicht in die
 *    Oberflaeche. Der persoenliche Space traegt in oCIS den Anzeigenamen aus der
 *    automatischen Anlage, und der ist laut Messung unbrauchbar.
 */
import { getServerTranslator } from "@/i18n/server";
import { ensureTenantSpace, requireFilesAccess, withUserToken } from "@/lib/files/access.server";
import { listMyDrives, listSharedWithMe } from "@/lib/files/ocis-graph";
import { FILES_CASES_SPACE_ID } from "@/lib/files/cases-space";
import { FILES_OUTGOING_SPACE_ID } from "@/lib/files/outgoing-space";
import { filesErrorResponse, filesJsonResponse } from "@/lib/files/route-support.server";

export const dynamic = "force-dynamic";

/** Gemessen: der persoenliche Space traegt `driveType: "personal"`. */
const PERSONAL_DRIVE_TYPE = "personal";

/** Nicht exportiert: eine Route-Datei traegt nur ihre Handler nach aussen. */
type FilesSpace = {
  id: string;
  name: string;
  kind: "personal" | "company" | "cases" | "shared" | "outgoing";
};

export async function GET() {
  try {
    const access = await requireFilesAccess();
    const [own, incoming] = await withUserToken(access, (ctx) =>
      Promise.all([listMyDrives(ctx.base, ctx.token), listSharedWithMe(ctx.base, ctx.token)]),
    );
    const companyDriveId = await ensureTenantSpace(access, own);
    const { t } = await getServerTranslator(access.tenantId);

    const spaces: FilesSpace[] = [];
    // Fehlt er, ist die Antwort um einen Bereich kuerzer statt gar keine: oCIS
    // legt ihn beim ersten Zugriff selbst an, ein Fehlen waere also
    // voruebergehend und kein Grund, auch die uebrigen Bereiche zu verlieren.
    const personal = own.find((drive) => drive.driveType === PERSONAL_DRIVE_TYPE);
    if (personal !== undefined) {
      spaces.push({ id: personal.id, name: t("files.spaces.personal"), kind: "personal" });
    }
    spaces.push({ id: companyDriveId, name: t("files.spaces.company"), kind: "company" });
    spaces.push({
      id: FILES_CASES_SPACE_ID,
      name: t("files.spaces.cases"),
      kind: "cases",
    });

    // Alle eingehenden Freigaben haengen im selben Shares-Behaelter und tragen
    // deshalb dieselbe Space-Kennung; die einzelnen Freigaben sind dessen
    // Inhalt und erscheinen beim Auflisten. Zwei Bereiche mit derselben Kennung
    // waeren zwei Wege zu genau demselben Ordner.
    for (const id of new Set(incoming.map((share) => share.id))) {
      spaces.push({ id, name: t("files.spaces.shared"), kind: "shared" });
    }

    spaces.push({
      id: FILES_OUTGOING_SPACE_ID,
      name: t("files.spaces.outgoing"),
      kind: "outgoing",
    });

    return filesJsonResponse({ spaces });
  } catch (error) {
    return filesErrorResponse(error);
  }
}
