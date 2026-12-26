import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { WorkCollectionHub } from "@/components/work-collections/WorkCollectionHub";
import { loadTasksListContext } from "@/app/(main)/dashboard/tasks/_lib/load-tasks-list-context";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import {
  hasPermission,
  PERMISSION_KEYS,
} from "@/lib/permissions/requirePermission";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { loadCollectionHubContext } from "@/lib/work-collections/load-hub";
import { loadCollectionViewer } from "../actions";

type PageProps = {
  params: Promise<{ collectionId: string }>;
};

export default async function CollectionHubPage({ params }: PageProps) {
  const { collectionId } = await params;
  const supabase = await createClient();

  if (!(await hasPermission(supabase, PERMISSION_KEYS.COLLECTIONS_READ))) {
    redirect("/dashboard");
  }

  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const viewer = await loadCollectionViewer(supabase, tenantId, user.id);
  const hubResult = await loadCollectionHubContext(supabase, collectionId, viewer);

  if (!hubResult.ok) {
    if (hubResult.error === "not_found") notFound();
    const { t } = await getServerTranslator();
    return (
      <div
        role="alert"
        className="rounded-xl border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-6 text-sm text-[var(--shell-text-primary)]"
      >
        {t("collections.errors.update_failed")}
      </div>
    );
  }

  const hubContext = hubResult.data;

  const [canCreateTask, tasksList] = await Promise.all([
    Promise.resolve(true),
    loadTasksListContext(supabase, tenantId, { collectionId }),
  ]);

  return (
    <Suspense fallback={null}>
      <WorkCollectionHub
        collection={hubContext.collection}
        items={hubContext.items}
        projects={hubContext.projects}
        members={hubContext.members}
        permission={hubContext.permission}
        canCreateTask={canCreateTask}
        tasksList={{
          tasks: tasksList.tasks,
          hasMore: tasksList.hasMore,
          taskViewById: tasksList.taskViewById,
          assigneeOptions: tasksList.assigneeOptions,
          linkOptions: tasksList.linkOptions,
          tagSuggestions: tasksList.tagSuggestions,
          fileSummariesByTaskId: tasksList.fileSummariesByTaskId,
          currentUserId: user.id,
          canAssignToOthers: tasksList.canAssignToOthers,
          statuses: tasksList.statuses,
          canManageStatuses: tasksList.canManageStatuses,
        }}
      />
    </Suspense>
  );
}
