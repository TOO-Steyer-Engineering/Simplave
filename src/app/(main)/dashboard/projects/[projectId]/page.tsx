import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { EmailActivityCard } from "@/components/mail/EmailActivityCard";
import { FilesFolderExplorer } from "@/components/files/FilesFolderExplorer";
import { loadProjectFilesExplorerContext } from "@/lib/files/project-files-folder.server";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { getServerTranslator } from "@/i18n/server";
import { createClient } from "@/lib/database/server";
import { NotesClient } from "@/app/(main)/dashboard/notes/NotesClient";
import type { NoteAttachmentRow, NoteFolderRow, NoteRow } from "@/lib/notes/types";
import { selectWikiNotesDataset } from "@/lib/notes/project-wiki-scope";
import {
  DEFAULT_PROJECT_L3_TAB,
  PROJECT_L3_TABS,
  resolveContextTab,
  type ProjectL3Tab,
} from "@/lib/nav/arni-menu-ia";
import {
  hasAnyPermission,
  hasPermission,
  PERMISSION_KEYS,
  requireProjectsRead,
  requireProjectAccess,
} from "@/lib/permissions/requirePermission";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { loadTasksListContext } from "@/app/(main)/dashboard/tasks/_lib/load-tasks-list-context";
import { TasksListClient } from "@/app/(main)/dashboard/tasks/TasksListClient";
import { ProjectTimeEntriesPageClient } from "./work/zeiterfassung/ProjectTimeEntriesPageClient";
import { loadProjectFinanceReadModel } from "@/lib/projects/project-finance-read-model";
import { loadProjectHoursForecastCommercialsSnapshot } from "@/lib/projects/project-hours-forecast-commercials-read-model";
import { loadEffectiveRegionalSettings } from "@/lib/regional";
import { SiteDailyReports } from "@/app/(main)/dashboard/site/report/SiteDailyReports";
import { ProjectAdminDashboard } from "./commercials/ProjectAdminDashboard";
import { ProjectSiteLogPanel } from "@/components/projects/site-log/ProjectSiteLogPanel";
import {
  SiteHandoversPanel,
  SiteDocsSetup,
} from "./site-docs/SiteDocsPanels";
import { loadProjectMembersBrowseData } from "../members/_lib/load-project-members-browse-data";
import {
  PROJECT_BROWSE_SELECT,
  loadProjectBrowseContext,
  type ProjectBrowseRow,
} from "../_lib/load-project-browse-data";
import {
  PROJECT_MEMBERS_DEFAULT_QUERY,
  type ProjectMembersBrowseQuery,
} from "../members/_lib/project-members-client-query";
import { ProjectsMembersClient } from "../members/ProjectsMembersClient";
import { ProjectDetailGanttClient } from "@/components/projects/ProjectDetailGanttClient";
import { ProjectFormDialog } from "@/components/projects/ProjectFormDialog";
import { ProjectWorkLinesPanel } from "@/components/projects/ProjectWorkLinesPanel";
import { loadOrgChartContext } from "@/app/(main)/dashboard/org/chart/_lib/load-org-chart-context";
import { OrgChartClient } from "@/app/(main)/dashboard/org/chart/OrgChartClient";
import { loadPlanningCalendarData } from "@/app/(main)/dashboard/planning/calendar/planning-calendar-load";
import PlanningSchedulerNoSSR from "@/app/(main)/dashboard/planning/calendar/PlanningSchedulerNoSSR";
import { PlanningCalendarFrame } from "@/app/(main)/dashboard/planning/calendar/PlanningCalendarFrame";
import {
  PlanningCalendarFatalError,
  PlanningNoProjectNotice,
} from "@/app/(main)/dashboard/planning/calendar/PlanningCalendarNotices";

async function OverviewPanel({ projectId }: { projectId: string }) {
  const { supabase, user, tenantId } = await requireRequestAccessContext("/auth");
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  const { data: project } = await supabase
    .from("projects")
    .select(PROJECT_BROWSE_SELECT)
    .eq("id", projectId)
    .maybeSingle();

  const browse = project
    ? await loadProjectBrowseContext(supabase, tenantId, user.id, [
        project as ProjectBrowseRow,
      ])
    : null;
  const view = browse?.projectViewById[projectId] ?? null;
  const canEditPhoto = await hasAnyPermission(supabase, ["projects.write", "projects.manage"]);
  const canManageWorkLines = await hasPermission(supabase, "projects.manage");
  const canWriteWorkLines = await hasAnyPermission(supabase, ["projects.write", "projects.manage"]);

  const [{ data: workLineRows }, { data: milestoneRows }] = await Promise.all([
    supabase
      .from("project_work_lines")
      .select("id, position, title, description, quantity, unit, is_visible_to_crew, milestone_id")
      .eq("project_id", projectId)
      .order("position", { ascending: true }),
    supabase.from("project_milestones").select("id, title").eq("project_id", projectId),
  ]);

  const milestoneTitleById = new Map(
    (milestoneRows ?? []).map((row) => [String(row.id), String(row.title ?? "")]),
  );
  const workLines = (workLineRows ?? []).map((row) => ({
    id: String(row.id),
    position: Number(row.position),
    title: String(row.title ?? ""),
    description: row.description == null ? null : String(row.description),
    quantity: Number(row.quantity ?? 1),
    unit: row.unit == null ? null : String(row.unit),
    is_visible_to_crew: Boolean(row.is_visible_to_crew),
    milestoneTitle: row.milestone_id ? (milestoneTitleById.get(String(row.milestone_id)) ?? null) : null,
  }));

  return (
    <div className="space-y-4">
      {view && browse ? (
        <ProjectFormDialog
          layout="page"
          open
          project={view}
          tenantId={tenantId}
          customers={browse.customers}
          offers={browse.offersForEdit}
          orders={browse.ordersForEdit}
          canLinkFinance={browse.canLinkFinance}
          readOnly={!browse.canWrite}
          canEditPhoto={canEditPhoto}
        />
      ) : null}
      <ProjectWorkLinesPanel
        projectId={projectId}
        lines={workLines}
        canWrite={canWriteWorkLines}
        canManage={canManageWorkLines}
      />
      <EmailActivityCard entityType="project" entityId={projectId} />
    </div>
  );
}

async function AufgabenPanel({ projectId }: { projectId: string }) {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, user } = ctx;
  const tenantId = ctx.tenantId;
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  await requireProjectsRead(supabase, "/dashboard?error=forbidden");
  const { t } = await getServerTranslator();

  const { data: project } = await supabase
    .from("projects")
    .select("code, name")
    .eq("id", projectId)
    .maybeSingle();

  const projectLabel = project
    ? `${project.code ? `${project.code} – ` : ""}${project.name}`
    : projectId;

  const {
    tasks,
    hasMore,
    taskViewById,
    assigneeOptions,
    linkOptions,
    tagSuggestions,
    fileSummariesByTaskId,
    canAssignToOthers,
    statuses,
    canManageStatuses,
  } = await loadTasksListContext(supabase, tenantId, {
    linkedEntityType: "project",
    linkedEntityId: projectId,
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <TasksListClient
        tasks={tasks}
        hasMore={hasMore}
        taskViewById={taskViewById}
        assigneeOptions={assigneeOptions}
        linkOptions={linkOptions}
        tagSuggestions={tagSuggestions}
        fileSummariesByTaskId={fileSummariesByTaskId}
        currentUserId={user.id}
        canAssignToOthers={canAssignToOthers}
        statuses={statuses}
        canManageStatuses={canManageStatuses}
        scope={{
          title: `${t("projectWork.tasks")} · ${projectLabel}`,
          linkedEntityType: "project",
          linkedEntityId: projectId,
        }}
      />
    </div>
  );
}

async function MeilensteinePanel({ projectId }: { projectId: string }) {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, user } = ctx;
  const tenantId = ctx.tenantId;
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  await requireProjectsRead(supabase, "/dashboard?error=forbidden");

  const { data: project } = await supabase
    .from("projects")
    .select("code, name, start_date, end_date, actual_start_date, actual_end_date")
    .eq("id", projectId)
    .maybeSingle();

  const projectLabel = project
    ? `${project.code ? `${project.code} – ` : ""}${project.name}`
    : projectId;

  const [{ data: milestoneData, error: milestoneError }, tasksCtx] = await Promise.all([
    supabase
      .from("project_milestones")
      .select("id, project_id, title, due_date, completed_at")
      .eq("project_id", projectId)
      .not("due_date", "is", null)
      .order("due_date", { ascending: true }),
    loadTasksListContext(supabase, tenantId, {
      linkedEntityType: "project",
      linkedEntityId: projectId,
    }),
  ]);

  if (milestoneError) throw new Error(milestoneError.message);

  const milestones = (milestoneData ?? []).map((m) => ({
    id: String(m.id),
    projectId: String(m.project_id),
    title: String(m.title ?? ""),
    dueDate: String(m.due_date),
    completedAt: m.completed_at ?? null,
  }));

  const canWrite = await hasAnyPermission(supabase, ["projects.write", "projects.manage"]);
  const canManage = await hasPermission(supabase, "projects.manage");

  const { data: workLineData } = await supabase
    .from("project_work_lines")
    .select("id, position, title, is_visible_to_crew, milestone_id")
    .eq("project_id", projectId)
    .order("position", { ascending: true });

  const workLines = (workLineData ?? []).map((row) => ({
    id: String(row.id),
    position: Number(row.position),
    title: String(row.title ?? ""),
    is_visible_to_crew: Boolean(row.is_visible_to_crew),
    milestone_id: row.milestone_id == null ? null : String(row.milestone_id),
  }));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ProjectDetailGanttClient
        projectId={projectId}
        projectLabel={projectLabel}
        project={{
          plannedStart: project?.start_date ?? null,
          plannedEnd: project?.end_date ?? null,
          actualStart: project?.actual_start_date ?? null,
          actualEnd: project?.actual_end_date ?? null,
        }}
        milestones={milestones}
        tasks={tasksCtx.tasks}
        statuses={tasksCtx.statuses}
        taskViewById={tasksCtx.taskViewById}
        assigneeOptions={tasksCtx.assigneeOptions}
        currentUserId={user.id}
        canWrite={canWrite}
        canManage={canManage}
        workLines={workLines}
      />
    </div>
  );
}

async function ZeiterfassungPanel({ projectId }: { projectId: string }) {
  const supabase = await createClient();
  await requireProjectsRead(supabase, "/dashboard?error=forbidden");
  const { t } = await getServerTranslator();

  const { data: project } = await supabase
    .from("projects")
    .select("code, name")
    .eq("id", projectId)
    .maybeSingle();

  const projectLabel = project
    ? `${project.code ? `${project.code} – ` : ""}${project.name}`
    : projectId;

  // Stundenberichte von Fremdpersonal einlesen: nur mit Projektverwaltung, Auswahl = Mitglieder.
  let reportMembers: Array<{ id: string; label: string }> | null = null;
  if (await hasPermission(supabase, "projects.manage")) {
    const { data: memberRows } = await supabase
      .from("project_members")
      .select("employee_id, member_role")
      .eq("project_id", projectId);
    const ids = [...new Set((memberRows ?? []).map((m) => String(m.employee_id)))];
    const { data: employeeRows } = ids.length
      ? await supabase.from("hr_core_employees").select("id, first_name, last_name").in("id", ids)
      : { data: [] as Array<{ id: string; first_name: string; last_name: string }> };
    const external = new Set(
      (memberRows ?? []).filter((m) => m.member_role === "external").map((m) => String(m.employee_id)),
    );
    reportMembers = (employeeRows ?? [])
      .map((e) => ({ id: String(e.id), label: `${e.last_name}, ${e.first_name}`, external: external.has(String(e.id)) }))
      // Externe zuerst, dann alphabetisch.
      .sort((a, b) => Number(b.external) - Number(a.external) || a.label.localeCompare(b.label))
      .map(({ id, label }) => ({ id, label }));
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <ShellPageTitle
        title={t("projects.view.timeEntries.pageTitle")}
        description={t("projects.view.timeEntries.pageDescription", {
          project: projectLabel,
        })}
      />
      <ProjectTimeEntriesPageClient projectId={projectId} reportMembers={reportMembers} />
    </div>
  );
}

async function KalenderPanel({ projectId }: { projectId: string }) {
  const supabase = await createClient();
  await requireProjectAccess(supabase, projectId, "/dashboard?error=forbidden");
  const result = await loadPlanningCalendarData({ projectId });

  if (result.kind === "error") {
    return (
      <PlanningCalendarFatalError
        locale={result.locale}
        messages={result.messages}
        t={result.t}
        title={result.t("projects.plan.calendarLabel")}
      />
    );
  }

  const { data } = result;
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <PlanningCalendarFrame>
        <PlanningNoProjectNotice t={result.t} hasNoProject={data.hasNoProject} />
        <PlanningSchedulerNoSSR
          locale={data.locale}
          selectedProjectId={data.selectedProjectId || projectId}
          initialView={data.initialView}
          initialDate={data.initialDate}
          people={data.people}
          entries={data.entries}
          workLines={data.workLines}
          systemTypes={data.systemTypes}
          projects={data.projects}
          costCenters={data.costCenters}
          defaultCostCenterId={data.defaultCostCenterId}
          showDepartment={data.showDepartment}
          showCompany={data.showCompany}
          showPosition={data.showPosition}
          embedded
        />
      </PlanningCalendarFrame>
    </div>
  );
}

async function WikiPanel({ projectId }: { projectId: string }) {
  const { t } = await getServerTranslator();
  const supabase = await createClient();
  if (!(await hasPermission(supabase, PERMISSION_KEYS.NOTES_READ))) {
    return <p className="text-sm text-muted-foreground">{t("projects.detail.wikiUnavailable")}</p>;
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

  const canWrite = await hasPermission(supabase, PERMISSION_KEYS.NOTES_WRITE);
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

async function DateienPanel({
  projectId,
  initialPath,
  initialPreviewName,
  nameQuery,
}: {
  projectId: string;
  initialPath?: string;
  initialPreviewName?: string | null;
  nameQuery?: string;
}) {
  const { t } = await getServerTranslator();
  const { supabase } = await requireRequestAccessContext("/auth/login");
  const { data: project } = await supabase
    .from("projects")
    .select("name")
    .eq("id", projectId)
    .maybeSingle();
  const name = typeof project?.name === "string" ? project.name : "";
  const ctx = await loadProjectFilesExplorerContext(name);
  if (ctx.kind === "unavailable") {
    return <p className="text-sm text-muted-foreground">{t("projectDocs.filesUnavailable")}</p>;
  }
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <FilesFolderExplorer
        driveId={ctx.driveId}
        rootPath={ctx.rootPath}
        rootLabel={t("files.explorerHome")}
        hideRootCrumb
        canWrite={ctx.canWrite}
        canShare={ctx.canShare}
        filesOpenHref={ctx.filesOpenHref}
        initialPath={initialPath}
        initialPreviewName={initialPreviewName}
        nameQuery={nameQuery}
      />
    </div>
  );
}

async function MitgliederPanel({ projectId }: { projectId: string }) {
  const { supabase, user, tenantId } = await requireRequestAccessContext("/auth/login");
  await requireProjectsRead(supabase, "/dashboard?error=forbidden");
  if (!tenantId) redirect("/auth/login");

  const browse = await loadProjectMembersBrowseData(supabase, tenantId);
  const browseQuery: ProjectMembersBrowseQuery = {
    ...PROJECT_MEMBERS_DEFAULT_QUERY,
    project: projectId,
  };

  const projectIds = [...new Set(browse.rows.map((row) => row.projectId))];
  const projectList = browse.projects
    .filter((project) => projectIds.includes(project.id))
    .map((project) => ({
      id: project.id,
      code: project.code,
      name: project.name,
      is_active: project.isActive,
      status: null,
      updated_at: "",
      description: null,
      start_date: null,
      end_date: null,
      actual_start_date: null,
      actual_end_date: null,
      budget_hours: null,
      is_billable: false,
      customer_name: null,
      legal_entity_id: null,
      finance_customer_id: null,
      photo_url: null,
    }));

  const { projectViewById } = await loadProjectBrowseContext(
    supabase,
    tenantId,
    user.id,
    projectList,
  );

  return (
    <ProjectsMembersClient
      rows={browse.rows}
      projects={browse.projects}
      employees={browse.employees}
      vendors={browse.vendors}
      projectViewById={projectViewById}
      canManage={browse.canManage}
      browseQuery={browseQuery}
    />
  );
}

async function OrganigramPanel({ projectId }: { projectId: string }) {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, roles } = ctx;
  const tenantId = ctx.tenantId;
  if (!tenantId) redirect("/dashboard?error=no_tenant");
  await requireProjectsRead(supabase, "/dashboard?error=forbidden");
  await requireProjectAccess(supabase, projectId, "/dashboard?error=forbidden");

  const context = await loadOrgChartContext(supabase, tenantId, roles);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <OrgChartClient
        departments={context.departments}
        people={context.people}
        projects={context.projects}
        canEdit={context.canEdit}
        canOpenHr={context.canOpenHr}
        initialProjectId={projectId}
        embedded
        lockProjectFilter
      />
    </div>
  );
}

async function AdminPanel({ projectId }: { projectId: string }) {
  const supabase = await createClient();
  await requireProjectsRead(supabase, "/dashboard?error=forbidden");
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user?.id ?? "")
    .maybeSingle();
  const tenantId = profile?.tenant_id as string | undefined;

  const readModel =
    tenantId != null
      ? await loadProjectFinanceReadModel(supabase, tenantId, projectId)
      : { ok: false as const, error: "TENANT_NOT_SET" };

  const regionalSettings = await loadEffectiveRegionalSettings(supabase, tenantId);
  const hoursForecastSnapshot =
    tenantId != null
      ? await loadProjectHoursForecastCommercialsSnapshot(supabase, tenantId, projectId)
      : null;

  if (!readModel.ok || tenantId == null) {
    return (
      <div className="rounded-lg border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] p-4 text-sm text-[var(--status-bad-fg)]">
        {readModel.ok ? "TENANT_NOT_SET" : readModel.error}
      </div>
    );
  }

  return (
    <ProjectAdminDashboard
      projectId={projectId}
      tenantId={tenantId}
      readModel={readModel}
      hoursForecastSnapshot={hoursForecastSnapshot}
      regionalSettings={regionalSettings}
    />
  );
}

async function canReadSiteDocs(projectId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("can_access_project_capability", {
    p_project_id: projectId,
    p_capability: "sitelog.read",
  });
  return data === true;
}

async function SiteDocsGate({
  projectId,
  children,
}: {
  projectId: string;
  children: ReactNode;
}) {
  if (!(await canReadSiteDocs(projectId))) {
    const { t } = await getServerTranslator();
    return <p className="text-sm text-muted-foreground">{t("siteDocs.unavailable")}</p>;
  }
  return children;
}

async function BautagebuchPanel({ projectId }: { projectId: string }) {
  const supabase = await createClient();
  const [canRead, canWrite] = await Promise.all([
    canReadSiteDocs(projectId),
    hasPermission(supabase, "projects.sitelog.write"),
  ]);
  if (!canRead) {
    const { t } = await getServerTranslator();
    return <p className="text-sm text-muted-foreground">{t("siteDocs.unavailable")}</p>;
  }
  return (
    <ProjectSiteLogPanel
      active
      projectId={projectId}
      canRead={canRead}
      canWrite={canWrite}
      canManagePlan={false}
    />
  );
}

/** Tagesberichte wie in der Baustelle: Zeitzone und Sprache des Mandanten. */
async function ReportsPanel({ projectId }: { projectId: string }) {
  const { supabase, tenantId } = await requireRequestAccessContext("/auth/login");
  const rs = await loadEffectiveRegionalSettings(supabase, tenantId);
  return <SiteDailyReports projectId={projectId} timeZone={rs.timezone} intlLocale={rs.intlLocale} />;
}

async function renderPanel(
  tab: ProjectL3Tab,
  projectId: string,
  fileSearch: { path?: string; preview?: string; q?: string },
) {
  switch (tab) {
    case "overview":
      return <OverviewPanel projectId={projectId} />;
    case "aufgaben":
      return <AufgabenPanel projectId={projectId} />;
    case "meilensteine":
      return <MeilensteinePanel projectId={projectId} />;
    case "zeiterfassung":
      return <ZeiterfassungPanel projectId={projectId} />;
    case "kalender":
      return <KalenderPanel projectId={projectId} />;
    case "wiki":
      return <WikiPanel projectId={projectId} />;
    case "dateien":
      return (
        <DateienPanel
          projectId={projectId}
          initialPath={fileSearch.path}
          initialPreviewName={fileSearch.preview ?? null}
          nameQuery={fileSearch.q}
        />
      );
    case "bautagebuch":
      return <BautagebuchPanel projectId={projectId} />;
    case "massnahmen":
      return (
        <SiteDocsGate projectId={projectId}>
          {/* Maßnahmen sind Aufgaben (Reiter Aufgaben); hier bleibt die Einrichtung. */}
          <SiteDocsSetup projectId={projectId} />
        </SiteDocsGate>
      );
    case "uebergaben":
      return (
        <SiteDocsGate projectId={projectId}>
          <SiteHandoversPanel projectId={projectId} />
        </SiteDocsGate>
      );
    case "berichte":
      return (
        <SiteDocsGate projectId={projectId}>
          <ReportsPanel projectId={projectId} />
        </SiteDocsGate>
      );
    case "mitglieder":
      return <MitgliederPanel projectId={projectId} />;
    case "organigram":
      return <OrganigramPanel projectId={projectId} />;
    case "admin":
      return <AdminPanel projectId={projectId} />;
    default: {
      const _exhaustive: never = tab;
      return _exhaustive;
    }
  }
}

export default async function ProjectDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ tab?: string; path?: string; preview?: string; q?: string }>;
}) {
  const { projectId } = await params;
  const supabase = await createClient();
  await requireProjectsRead(supabase, "/dashboard?error=forbidden");
  const sp = await searchParams;
  const tab = resolveContextTab(sp.tab, PROJECT_L3_TABS, DEFAULT_PROJECT_L3_TAB);
  return renderPanel(tab, projectId, { path: sp.path, preview: sp.preview, q: sp.q });
}
