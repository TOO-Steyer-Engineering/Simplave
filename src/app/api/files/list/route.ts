/**
 * Der Inhalt eines Ordners.
 *
 * Die Route selbst ist duenn -- das ist Absicht: Zugriffskontext, Space-Pruefung
 * und Pfadpruefung liegen in `route-support.server.ts`, damit die Schreib-, die
 * Upload- und die Teilen-Routen dieselbe Grenze benutzen statt sie abzuschreiben.
 *
 * Zurueck geht der Pfad, nie eine Adresse (Sicherheitsauflage 1), und er ist
 * dekodiert: kodiert wird genau einmal, an der WebDAV-Grenze.
 */
import { requireFilesAccess, readTenantSpace } from "@/lib/files/access.server";
import { hideReservedCompanyEntries } from "@/lib/files/cases-space";
import { listFolder } from "@/lib/files/ocis-webdav";
import {
  hideSensitiveSiteDocuments,
  pathContainsSensitiveSiteDocument,
} from "@/lib/files/site-document-guard";
import { canSeeCommercialProjectFiles } from "@/lib/files/site-document-guard.server";
import { FilesAccessError } from "@/lib/files/space-guard";
import {
  filesErrorResponse,
  filesJsonResponse,
  readTarget,
  withCheckedTarget,
} from "@/lib/files/route-support.server";

export const dynamic = "force-dynamic";

/**
 * Ein Eintrag, dessen Name die Pfadpruefung nicht besteht, kostet seinen
 * Eintrag und nicht die Liste -- solche Namen entstehen ausserhalb dieser
 * Anwendung. Wer die Datei danach im Explorer sucht, findet sie nicht und hat
 * ohne diese Zeile keinen Anhaltspunkt, warum. In den Antwortvertrag gehoert
 * die Zahl nicht: die Oberflaeche kann damit nichts anfangen.
 *
 * Der Pfad bleibt draussen. `route-support.server.ts` begruendet die Adressierung
 * ueber den Koerper damit, dass ein Pfad nicht in Protokolle gehoert -- dann darf
 * ihn diese Zeile nicht doch hineinschreiben. Ein Pfad besteht aus Dateinamen,
 * und Dateinamen sind haeufig personenbezogen ("Kuendigung Meier.pdf"); ein
 * Serverprotokoll hat andere Leser und andere Aufbewahrungsfristen als die
 * Ablage selbst. Der Space bleibt: eine Kennung ohne Aussage ueber den Inhalt,
 * und sie genuegt, um die Stelle zu finden.
 */
function reportSkipped(driveId: string, count: number): void {
  console.warn(
    `[files] ${count} Eintrag/Eintraege beim Auflisten uebersprungen: ` +
      "der Name besteht die Pfadpruefung nicht",
    { driveId },
  );
}

export async function GET(request: Request) {
  try {
    const access = await requireFilesAccess({ allowShareOnly: true });
    const target = readTarget(request);
    const concealCommercial =
      new URL(request.url).searchParams.get("concealCommercial") === "1" ||
      !(await canSeeCommercialProjectFiles());
    if (concealCommercial && pathContainsSensitiveSiteDocument(target.path)) {
      throw new FilesAccessError("not_found");
    }
    const entries = await withCheckedTarget(access, target, async (ctx) => {
      const listed = await listFolder(
        ctx.base,
        ctx.token,
        target.driveId,
        target.path,
        (count) => reportSkipped(target.driveId, count),
      );
      const company = await readTenantSpace(access.tenantId);
      const visible =
        company !== null && company === target.driveId
          ? hideReservedCompanyEntries(target.path, listed)
          : listed;
      return concealCommercial ? hideSensitiveSiteDocuments(visible) : visible;
    });
    return filesJsonResponse({ entries });
  } catch (error) {
    return filesErrorResponse(error);
  }
}
