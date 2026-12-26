import { createClient } from "@/lib/database/server";
import { requireMailRead } from "@/lib/permissions/requirePermission";
import { loadMailAccounts, loadMailFolders, loadMailTags } from "@/lib/mail/queries";
import { parseMailViewSearch } from "@/lib/mail/mail-view-href";
import { mailAccountNeedsSelfClaim } from "@/lib/mail/account-access";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { loadTasksAssignmentContext } from "@/lib/tasks/tenant-tasks-assignment-policy";
import { listTenantTaskAssigneeOptions } from "@/lib/tasks/tenant-tasks-service";
import { MailClient } from "@/components/mail/MailClient";
import type { MailTaskContext } from "@/components/mail/MailTaskDialog";
import type { MailTag } from "@/lib/mail/types";

export const dynamic = "force-dynamic";

export default async function MailPage({
  searchParams,
}: {
  searchParams: Promise<{
    message?: string;
    folder?: string;
    q?: string;
    unread?: string;
    flagged?: string;
    unassigned?: string;
    tag?: string;
  }>;
}) {
  const supabase = await createClient();
  await requireMailRead(supabase);

  const tenantId = await resolveEffectiveTenantId();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [accounts, folders, tags, taskContext, params] = await Promise.all([
    loadMailAccounts(supabase, { purpose: "use", userId: user?.id ?? "" }),
    loadMailFolders(supabase),
    tenantId ? loadMailTags(supabase, tenantId) : Promise.resolve<MailTag[]>([]),
    loadMailTaskContext(supabase, tenantId, user?.id ?? null),
    searchParams,
  ]);
  const view = parseMailViewSearch(params);
  const manageAccounts =
    accounts.length === 0 && user
      ? await loadMailAccounts(supabase, { purpose: "manage", userId: user.id })
      : [];
  const hasUnassignedAccounts = manageAccounts.some((account) => mailAccountNeedsSelfClaim(account));

  return (
    <MailClient
      tenantId={tenantId ?? ""}
      initialAccounts={accounts}
      initialFolders={folders}
      initialTags={tags}
      taskContext={taskContext}
      initialMessageId={view.messageId}
      initialFolderId={view.folderId}
      initialSearch={view.search}
      initialFilter={view.filter}
      hasUnassignedAccounts={hasUnassignedAccounts}
    />
  );
}

/** Zuweisungs-Optionen fuer „Aufgabe aus E-Mail“. */
async function loadMailTaskContext(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string | null,
  userId: string | null,
): Promise<MailTaskContext | null> {
  if (!tenantId || !userId) return null;
  const [assigneeOptions, assignmentCtx] = await Promise.all([
    listTenantTaskAssigneeOptions(supabase, tenantId),
    loadTasksAssignmentContext(supabase, tenantId),
  ]);
  return {
    assigneeOptions,
    currentUserId: userId,
    canAssignToOthers: assignmentCtx.canAssignToOthers,
  };
}
