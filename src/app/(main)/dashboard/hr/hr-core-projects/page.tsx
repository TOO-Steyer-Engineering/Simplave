import { redirect } from "next/navigation";
import { loadProjectHoursRows } from "@/lib/projects/project-hours-daily";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { HrCoreProjectsListClient } from "./HrCoreProjectsListClient";
import type { HrCoreProjectRow } from "./types";

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const { t } = await getServerTranslator();
  const supabase = await createClient();

  type RoleJoinRow = { roles: { name: string }[] | null };
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr || !user) redirect("/auth");

  const { data: roleRes } = await supabase
    .from("user_roles")
    .select("roles(name)")
    .eq("user_id", user.id);
  const roleNames = ((roleRes ?? []) as unknown as RoleJoinRow[])
    .flatMap((r) => r.roles ?? [])
    .map((r) => r.name);
  const canAccess = roleNames.includes("admin") || roleNames.includes("hr") || roleNames.includes("office");

  if (!canAccess) {
    return (
      <div className="space-y-4">
        <ShellPageTitle title={t("dashboard.personnel.hrCore.projects.title")} />
        <div className="rounded-[5px] border bg-[var(--shell-card-bg)] p-6">
          <p className="text-[var(--status-bad-fg)]">{t("common.accessDenied")}</p>
        </div>
      </div>
    );
  }

  const { data: projects } = await supabase
    .from("projects")
    .select("*")
    .order("status")
    .order("name");

  const projectList = (projects ?? []) as HrCoreProjectRow[];

  const hoursSums = await loadProjectHoursRows(supabase);

  const hoursMap: Record<string, number> = {};
  for (const entry of (hoursSums ?? []) as { project_id: string; worked_hours: number }[]) {
    hoursMap[entry.project_id] = (hoursMap[entry.project_id] ?? 0) + entry.worked_hours;
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <ShellPageTitle
        title={t("dashboard.personnel.hrCore.projects.title")}
        description={t("dashboard.personnel.hrCore.projects.subtitle")}
      />
      <HrCoreProjectsListClient
        projects={projectList}
        hoursMap={hoursMap}
        feedback={{ ok: sp.ok, error: sp.error }}
      />
    </div>
  );
}
