import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { loadTasksListContext } from "./_lib/load-tasks-list-context";
import { TasksListClient } from "./TasksListClient";

export default async function TasksPage() {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, user } = ctx;
  const tenantId = ctx.tenantId;
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  const { tasks, hasMore, taskViewById, assigneeOptions, linkOptions, tagSuggestions, fileSummariesByTaskId, canAssignToOthers, statuses, canManageStatuses } =
    await loadTasksListContext(supabase, tenantId);

  return (
    <Suspense fallback={null}>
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
      />
    </Suspense>
  );
}
