/**
 * Die Seite der Dateiablage -- Huelle und Torwaechter, sonst nichts.
 *
 * Sie holt bewusst keine Ordnerliste vor: der Inhalt haengt an Bereich und Pfad,
 * die erst im Browser gewaehlt werden, und `/api/files/*` ist der einzige Weg
 * dorthin (Sicherheitsauflage 1). Ein Vorladen muesste die Pruefungen der Route
 * abschreiben -- und ein nicht erreichbarer oCIS wuerde die Seite selbst
 * scheitern lassen, wo laut Spec nur ein Banner erscheinen darf.
 *
 * Die Torwaechter stehen in der Reihenfolge aus dem Plan (wie
 * `src/app/(main)/dashboard/documents/page.tsx`): Anmeldung und Recht.
 */
import { redirect } from "next/navigation";

import { TreePageHeader, TreePageMain, TreePageSection } from "@/components/layout/tree-page";
import { getServerTranslator } from "@/i18n/server";
import { createClient } from "@/lib/database/server";
import { hasPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";

import { FilesClient } from "./FilesClient";

export default async function FilesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  if (!(await hasPermission(supabase, PERMISSION_KEYS.FILES_READ))) {
    redirect("/dashboard?error=forbidden");
  }

  // Der wirksame Mandant, nicht `profiles.tenant_id`: der Navigationspunkt
  // (`getFilesSidebarVisible`) und `requireFilesAccess` lesen denselben Wert.
  // Wer hier den Heimatmandanten naehme, koennte nach einem Firmenwechsel eine
  // Seite oeffnen, deren Routen das Modul fuer abgeschaltet halten.
  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) redirect("/dashboard?error=forbidden");

  // Getrennt abgefragt, weil sie getrennt sind: `files.write` aendert Inhalt,
  // `files.share` aendert, wer den Inhalt ueberhaupt sieht (Spec, "Rechte").
  const [canWrite, canShare] = await Promise.all([
    hasPermission(supabase, PERMISSION_KEYS.FILES_WRITE),
    hasPermission(supabase, PERMISSION_KEYS.FILES_SHARE),
  ]);
  const { t } = await getServerTranslator(tenantId);

  return (
    <TreePageMain className="flex min-h-0 flex-1 flex-col">
      <TreePageHeader title={t("files.title")} />
      <TreePageSection variant="structured" className="flex min-h-0 flex-1 flex-col">
        <FilesClient canWrite={canWrite} canShare={canShare} />
      </TreePageSection>
    </TreePageMain>
  );
}
