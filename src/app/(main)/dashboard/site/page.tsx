import { redirect } from "next/navigation";
import { Suspense } from "react";

import { FilesFolderExplorer } from "@/components/files/FilesFolderExplorer";
import { NotesClient } from "@/app/(main)/dashboard/notes/NotesClient";
import { getServerTranslator } from "@/i18n/server";
import { loadProjectFilesExplorerContext } from "@/lib/files/project-files-folder.server";
import { loadSharedProjectFolder } from "@/lib/files/project-member-shares.server";
import type { NoteAttachmentRow, NoteFolderRow, NoteRow } from "@/lib/notes/types";
import { selectWikiNotesDataset } from "@/lib/notes/project-wiki-scope";
import {
  PERMISSION_KEYS,
  hasAnyPermission,
  hasPermission,
} from "@/lib/permissions/requirePermission";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { Routes } from "@/lib/routes";
import { parseSiteFieldSection } from "@/lib/site-field/site-field-url";

import { loadTasksListContext } from "@/app/(main)/dashboard/tasks/_lib/load-tasks-list-context";
import { TasksListClient } from "@/app/(main)/dashboard/tasks/TasksListClient";
import { formatDateRegional, loadEffectiveRegionalSettings } from "@/lib/regional";

import { loadSitePlanData } from "@/lib/site-field/site-plan-data.server";

import { SiteFieldClient, type SiteFieldProject } from "./SiteFieldClient";
import { SitePlanBoard } from "./plan/SitePlanBoard";
import { SiteDailyReports } from "./report/SiteDailyReports";
import { SiteToday, type SiteTodayEntry, type SiteTodayTask } from "./SiteToday";

const CLOSED_TASK_STATUSES = ["done", "cancelled"];

/** Heute: Einträge des Tages und offene Aufgaben am Projekt (eigene zuerst). */
async function SiteTodaySlot({ projectId, canSiteLogRead }: { projectId: string; canSiteLogRead: boolean }) {
  const { t } = await getServerTranslator();
  const { supabase, user, tenantId } = await requireRequestAccessContext("/auth/login");
  const rs = await loadEffectiveRegionalSettings(supabase, tenantId);
  // Arbeitstag in der Zeitzone des Mandanten (wie die Stempeluhr), nicht in UTC.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: rs.timezone }).format(new Date());
  const timeFormat = new Intl.DateTimeFormat(rs.intlLocale, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: rs.timezone,
  });

  const [entriesRes, tasksRes] = await Promise.all([
    canSiteLogRead
      ? supabase
          .from("project_site_log_entries")
          .select("id, occurred_at, category, events, project_site_log_entry_attachments(count)")
          .eq("project_id", projectId)
          .eq("log_date", today)
          .order("occurred_at", { ascending: false })
          .limit(20)
      : Promise.resolve({ data: [] as unknown[] }),
    supabase
      .from("tenant_tasks")
      .select("id, title, status, due_date, assignee_user_id")
      .eq("linked_entity_type", "project")
      .eq("linked_entity_id", projectId)
      .not("status", "in", `(${CLOSED_TASK_STATUSES.join(",")})`)
      .order("due_date", { ascending: true, nullsFirst: false })
      .limit(20),
  ]);

  const entries: SiteTodayEntry[] = ((entriesRes.data ?? []) as Record<string, unknown>[]).map((row) => {
    const attachments = row.project_site_log_entry_attachments as { count?: number }[] | undefined;
    const occurred = typeof row.occurred_at === "string" ? new Date(row.occurred_at) : null;
    return {
      id: String(row.id),
      time: occurred ? timeFormat.format(occurred) : "",
      category: String(row.category ?? "event"),
      text: String(row.events ?? "").trim(),
      photoCount: attachments?.[0]?.count ?? 0,
    };
  });

  const mine = user?.id ?? null;
  const taskRows = ((tasksRes.data ?? []) as Record<string, unknown>[])
    .sort((a, b) => Number(b.assignee_user_id === mine) - Number(a.assignee_user_id === mine))
    .slice(0, 5);
  const tasks: SiteTodayTask[] = taskRows.map((row) => {
    const status = String(row.status ?? "open");
    const due = typeof row.due_date === "string" ? row.due_date : null;
    return {
      id: String(row.id),
      title: String(row.title ?? ""),
      status,
      statusLabel: status,
      dueLabel: due ? t("siteField.todayView.due", { date: formatDateRegional(rs, due) }) : null,
    };
  });

  return <SiteToday projectId={projectId} entries={entries} tasks={tasks} />;
}

/** Aufgaben: die normalen Aufgaben am Projekt (Maßnahmen gehen darin auf). */
async function SiteTasks({ projectId, projectName }: { projectId: string; projectName: string }) {
  const { t } = await getServerTranslator();
  const { supabase, user, tenantId } = await requireRequestAccessContext("/auth/login");
  if (!tenantId || !user) redirect("/auth/login");
  const ctx = await loadTasksListContext(supabase, tenantId, {
    linkedEntityType: "project",
    linkedEntityId: projectId,
  });
  return (
    <TasksListClient
      tasks={ctx.tasks}
      hasMore={ctx.hasMore}
      taskViewById={ctx.taskViewById}
      assigneeOptions={ctx.assigneeOptions}
      linkOptions={ctx.linkOptions}
      tagSuggestions={ctx.tagSuggestions}
      fileSummariesByTaskId={ctx.fileSummariesByTaskId}
      currentUserId={user.id}
      canAssignToOthers={ctx.canAssignToOthers}
      statuses={ctx.statuses}
      canManageStatuses={ctx.canManageStatuses}
      scope={{
        title: `${t("siteField.tasks")} · ${projectName}`,
        linkedEntityType: "project",
        linkedEntityId: projectId,
      }}
    />
  );
}

async function SiteFiles({
  projectName,
  memberOnly,
}: {
  projectName: string;
  projectId: string;
  memberOnly: boolean;
}) {
  const { t } = await getServerTranslator();
  if (memberOnly) {
    // Externe Mitglieder: nur der ihnen freigegebene Projektordner, nie die Firmenablage.
    const shared = await loadSharedProjectFolder(projectName);
    if (!shared) {
      return <p className="text-sm text-muted-foreground">{t("siteField.filesMemberPending")}</p>;
    }
    return (
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <FilesFolderExplorer
          driveId={shared.driveId}
          rootPath={shared.rootPath}
          rootLabel={t("files.explorerHome")}
          hideRootCrumb
          canWrite={shared.canWrite}
          canShare={false}
          concealCommercial
          filesOpenHref={null}
        />
      </div>
    );
  }
  const ctx = await loadProjectFilesExplorerContext(projectName);
  if (ctx.kind === "unavailable") {
    return <p className="text-sm text-muted-foreground">{t("siteField.filesUnavailable")}</p>;
  }
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <FilesFolderExplorer
        driveId={ctx.driveId}
        rootPath={ctx.rootPath}
        rootLabel={t("files.explorerHome")}
        hideRootCrumb
        canWrite={ctx.canWrite}
        canShare={false}
        concealCommercial
        filesOpenHref={null}
      />
    </div>
  );
}

/** Pläne: Plan zuerst, Räume nach Fortschritt je Gewerk, Raum antippen, Phasen abhaken. */
async function SitePlans({ projectId, canCapture }: { projectId: string; canCapture: boolean }) {
  const { supabase, tenantId } = await requireRequestAccessContext("/auth/login");
  const [data, rs] = await Promise.all([
    loadSitePlanData(supabase, projectId),
    loadEffectiveRegionalSettings(supabase, tenantId),
  ]);
  return (
    <SitePlanBoard
      projectId={projectId}
      data={data}
      canCapture={canCapture}
      intlLocale={rs.intlLocale}
      timezone={rs.timezone}
    />
  );
}

/** Berichte: Tagesbericht prüfen, als PDF an die Bauleitung, unterschrieben zurück. */
async function SiteReports({ projectId }: { projectId: string }) {
  const { supabase, tenantId } = await requireRequestAccessContext("/auth/login");
  const rs = await loadEffectiveRegionalSettings(supabase, tenantId);
  return <SiteDailyReports projectId={projectId} timeZone={rs.timezone} intlLocale={rs.intlLocale} />;
}

async function SiteWiki({ projectId, memberOnly }: { projectId: string; memberOnly: boolean }) {
  const { t } = await getServerTranslator();
  const { supabase } = await requireRequestAccessContext("/auth/login");
  // Projektmitglieder ohne Rolle lesen das Wiki ihres Projekts (Datenbankregel prüft die Verknüpfung).
  if (!memberOnly && !(await hasPermission(supabase, PERMISSION_KEYS.NOTES_READ))) {
    return <p className="text-sm text-muted-foreground">{t("siteField.wikiUnavailable")}</p>;
  }

  const [{ data: folders }, { data: notes }, { data: attachments }, { data: folderLinks }, { data: noteLinks }] =
    await Promise.all([
      supabase
        .schema("notes")
        .from("folders")
        .select("id, parent_id, scope, owner_id, name, ancestor_ids, sort_order, deleted_at"),
      supabase
        .schema("notes")
        .from("notes")
        .select(
          "id, folder_id, owner_id, title, editor_kind, content_html, content_text, tags, inherit_shares, updated_at, updated_by, deleted_at, trashed_by_folder_cascade, ydoc_state",
        )
        .order("updated_at", { ascending: false }),
      supabase
        .schema("notes")
        .from("note_attachments")
        .select("id, note_id, file_name, mime_type, size_bytes, uploaded_at")
        .order("uploaded_at", { ascending: true }),
      supabase
        .schema("notes")
        .from("folder_links")
        .select("folder_id")
        .eq("entity_type", "project")
        .eq("entity_id", projectId),
      supabase
        .schema("notes")
        .from("note_links")
        .select("note_id")
        .eq("entity_type", "project")
        .eq("entity_id", projectId),
    ]);

  const dataset = selectWikiNotesDataset({
    folders: (folders ?? []) as NoteFolderRow[],
    notes: (notes ?? []) as NoteRow[],
    attachments: (attachments ?? []) as NoteAttachmentRow[],
    linkedFolderIds: (folderLinks ?? [])
      .map((row) => row.folder_id)
      .filter((id): id is string => typeof id === "string"),
    linkedNoteIds: (noteLinks ?? [])
      .map((row) => row.note_id)
      .filter((id): id is string => typeof id === "string"),
  });

  const canWrite = !memberOnly && (await hasPermission(supabase, PERMISSION_KEYS.NOTES_WRITE));
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const currentUserId = user?.id ?? null;
  const foreignOwnerIds = Array.from(
    new Set(
      dataset.folders
        .map((folder) => folder.owner_id)
        .filter((id): id is string => Boolean(id) && id !== currentUserId),
    ),
  );
  let folderOwnerNames: Record<string, string> = {};
  if (foreignOwnerIds.length > 0) {
    const { data: owners } = await supabase
      .from("profiles")
      .select("id, display_name, email")
      .in("id", foreignOwnerIds);
    folderOwnerNames = Object.fromEntries(
      (owners ?? []).map((owner) => [
        owner.id as string,
        ((owner.display_name as string) || (owner.email as string) || (owner.id as string)) as string,
      ]),
    );
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <Suspense fallback={null}>
        <NotesClient
          folders={dataset.folders}
          notes={dataset.notes}
          attachments={dataset.attachments}
          canWrite={canWrite}
          currentUserId={currentUserId}
          folderOwnerNames={folderOwnerNames}
          linkScope={{ entityType: "project", entityId: projectId }}
          embedded
        />
      </Suspense>
    </div>
  );
}

export default async function SiteFieldPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string; section?: string }>;
}) {
  const sp = await searchParams;
  const { supabase, tenantId } = await requireRequestAccessContext("/auth/login");
  if (!tenantId) redirect("/auth/login");

  // Mit Projektrechten alle aktiven Projekte, sonst nur die, in denen man Mitglied ist
  // (externe Mitarbeiter ohne Rolle). Ohne beides kein Baustellenmodus.
  const canProjects = await hasAnyPermission(supabase, ["projects.read", "projects.write", "projects.manage"]);
  let memberProjectIds: string[] = [];
  if (!canProjects) {
    const { data: memberRows } = await supabase.rpc("my_member_project_ids");
    memberProjectIds = ((memberRows ?? []) as unknown[])
      .map((row) => (typeof row === "string" ? row : String((row as Record<string, unknown>)?.my_member_project_ids ?? "")))
      .filter(Boolean);
    if (memberProjectIds.length === 0) redirect(Routes.selfService.timetracking);
  }

  let projectsQuery = supabase
    .from("projects")
    .select("id, code, name")
    .eq("tenant_id", tenantId)
    .eq("status", "ACTIVE")
    .eq("is_active", true)
    .order("name", { ascending: true });
  if (!canProjects) projectsQuery = projectsQuery.in("id", memberProjectIds);
  const { data } = await projectsQuery;

  const projects: SiteFieldProject[] = (data ?? []).map((row) => ({
    id: String(row.id),
    code: typeof row.code === "string" ? row.code : "",
    name: typeof row.name === "string" ? row.name : "",
  }));

  const projectId = typeof sp.project === "string" ? sp.project : null;
  const selected = projects.find((project) => project.id === projectId) ?? null;
  const section = parseSiteFieldSection(sp.section);
  // Rechte am gewählten Projekt: globale Rechte plus Rolle als Projektmitglied.
  let capabilities: string[] = [];
  if (selected) {
    const { data: caps } = await supabase.rpc("project_capabilities", { p_project_id: selected.id });
    capabilities = Array.isArray(caps) ? (caps as unknown[]).map(String) : [];
  }
  const canSiteLogRead = capabilities.includes("sitelog.read");
  const canSiteLogWrite = capabilities.includes("sitelog.write");
  const memberOnly = !canProjects;

  return (
    <SiteFieldClient
      projects={projects}
      projectId={selected?.id ?? null}
      section={section}
      canSiteLogRead={canSiteLogRead}
      canSiteLogWrite={canSiteLogWrite}
      canOpenProject={canProjects}
      todaySlot={
        selected && section === "today" ? (
          <SiteTodaySlot projectId={selected.id} canSiteLogRead={canSiteLogRead} />
        ) : null
      }
      tasksSlot={
        selected && section === "tasks" ? (
          <SiteTasks projectId={selected.id} projectName={selected.name} />
        ) : null
      }
      filesSlot={
        selected && section === "files" ? <SiteFiles projectName={selected.name} projectId={selected.id} memberOnly={memberOnly} /> : null
      }
      plansSlot={
        selected && section === "plans" && canSiteLogRead ? (
          <SitePlans projectId={selected.id} canCapture={canSiteLogWrite} />
        ) : null
      }
      reportsSlot={
        selected && section === "reports" && canSiteLogRead ? <SiteReports projectId={selected.id} /> : null
      }
      wikiSlot={selected && section === "wiki" ? <SiteWiki projectId={selected.id} memberOnly={memberOnly} /> : null}
    />
  );
}
