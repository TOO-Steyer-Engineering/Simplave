import { getServerTranslator } from "@/i18n/server";
import { createClient } from "@/lib/database/server";
import { loadBackupSettings } from "@/lib/backup/settings.server";
import { createLocalTarget } from "@/lib/backup/targets/local.server";
import { isOverdue, nextDue } from "@/lib/backup/schedule";
import { requirePlusAdmin } from "@/lib/plus/adminGate";
import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
  treePageSectionStackClass,
} from "@/components/layout/tree-page";

import { BackupsClient } from "./BackupsClient";

type SearchParams = Promise<{ ok?: string; error?: string }>;

/** Übersetzte Erfolgsmeldung zum `?ok=`-Code, oder null bei unbekanntem/fehlendem Code. */
function resolveOkMessage(code: string | undefined, t: (key: string) => string): string | null {
  switch (code) {
    case "saved":
      return t("backup.settings.saved");
    case "run":
      return t("backup.run.started");
    case "deleted":
      return t("backup.list.deleted");
    default:
      return null;
  }
}

/** Übersetzte Fehlermeldung zum `?error=`-Code, oder null bei unbekanntem/fehlendem Code. */
function resolveErrorMessage(code: string | undefined, t: (key: string) => string): string | null {
  switch (code) {
    case "invalid_path":
      return t("backup.error.invalidPath");
    case "save_failed":
      return t("backup.error.saveFailed");
    case "run_failed":
      return t("backup.error.runFailed");
    case "already_running":
      return t("backup.error.alreadyRunning");
    case "delete_failed":
      return t("backup.error.deleteFailed");
    default:
      return null;
  }
}

export default async function BackupsPage({
  searchParams,
}: {
  searchParams?: SearchParams;
}) {
  await requirePlusAdmin();

  const { t } = await getServerTranslator();
  const sp = (await searchParams) ?? {};
  const okMessage = resolveOkMessage(sp.ok, t);
  const errorMessage = resolveErrorMessage(sp.error, t);
  const supabase = await createClient();
  const settings = await loadBackupSettings(supabase);

  const { data: jobs } = await supabase
    .from("backup_jobs")
    .select("id, trigger, status, started_at, finished_at, file_ref, bytes, sha256, error_message")
    .order("started_at", { ascending: false })
    .limit(20);

  const storedBackups = settings.targetPath
    ? await createLocalTarget(settings.targetPath).list()
    : [];

  const lastSuccess = (jobs ?? []).find((j) => j.status === "completed") ?? null;
  const lastSuccessAt = lastSuccess?.started_at
    ? new Date(lastSuccess.started_at as string)
    : null;
  const now = new Date();
  const next = nextDue(settings, lastSuccessAt, now);
  // Überfällig heißt: die Automatik ist an und seit dem letzten erfolgreichen
  // Lauf ist mehr als ein Intervall vergangen. Bewusst isOverdue statt isDue:
  // isDue ist dem Zeitgeber vorbehalten und schlägt bei "weekly" nur am
  // konfigurierten Wochentag an — die Warnung hier soll aber an jedem Tag
  // sichtbar sein, an dem eine Sicherung überfällig ist.
  const overdue = isOverdue(settings, lastSuccessAt, now);

  return (
    <TreePageMain>
      <TreePageHeader title={t("backup.title")} description={t("backup.subtitle")} />
      <div className={treePageSectionStackClass}>
        <TreePageSection>
          <BackupsClient
            settings={settings}
            jobs={(jobs ?? []).map((j) => ({
              id: j.id as string,
              trigger: j.trigger as "manual" | "scheduled",
              status: j.status as "pending" | "running" | "completed" | "failed",
              startedAt: j.started_at as string,
              fileRef: (j.file_ref as string | null) ?? null,
              bytes: (j.bytes as number | null) ?? null,
              sha256: (j.sha256 as string | null) ?? null,
              errorMessage: (j.error_message as string | null) ?? null,
            }))}
            storedFileNames={storedBackups.map((s) => s.fileName)}
            nextRunIso={next ? next.toISOString() : null}
            overdue={overdue}
            feedbackOkMessage={okMessage}
            feedbackErrorMessage={errorMessage}
          />
        </TreePageSection>
      </div>
    </TreePageMain>
  );
}
