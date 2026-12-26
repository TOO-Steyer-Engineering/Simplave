import { createServiceRoleClient } from "@/lib/database/server";
import { getUserIdsWithPermission } from "@/lib/finance/finance-steering-notification-recipients";
import { createInAppNotifications } from "@/lib/notifications/create-in-app-notifications";
import {
  leaveDecisionCopy,
  leaveSubmittedCopy,
  resolveLeaveSubmitRecipientUserIds,
} from "@/lib/notifications/hr-leave-notify";
import { NOTIFICATION_SOURCE } from "@/lib/notifications/live-notification-diff";
import { excludeActor } from "@/lib/notifications/notification-source-id";
import { Routes } from "@/lib/routes";

async function lookupEmployeeUserId(
  service: Awaited<ReturnType<typeof createServiceRoleClient>>,
  tenantId: string,
  employeeId: string | null | undefined,
): Promise<string | null> {
  const id = employeeId?.trim();
  if (!id) return null;
  const { data } = await service
    .from("hr_core_employees")
    .select("user_id")
    .eq("id", id)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  return (data?.user_id as string | null) ?? null;
}

export async function notifyHrLeaveSubmitted(input: {
  tenantId: string;
  actorUserId: string;
  requestId: string;
  kind: "leave" | "flextime";
  managerEmployeeId?: string | null;
  managerUserId?: string | null;
}): Promise<void> {
  try {
    const service = await createServiceRoleClient();
    const managerUserId =
      input.managerUserId?.trim() ||
      (await lookupEmployeeUserId(service, input.tenantId, input.managerEmployeeId));
    const hrManage = await getUserIdsWithPermission(service, input.tenantId, "hr.manage");
    const userIds = excludeActor(
      resolveLeaveSubmitRecipientUserIds({
        managerUserId,
        hrManageUserIds: hrManage,
      }),
      input.actorUserId,
    );
    if (userIds.length === 0) return;
    const copy = leaveSubmittedCopy(input.kind);
    await createInAppNotifications(service, {
      tenantId: input.tenantId,
      userIds,
      category: "APPROVAL",
      title: copy.title,
      body: copy.body,
      link: Routes.manager,
      sourceType:
        input.kind === "flextime"
          ? NOTIFICATION_SOURCE.HR_FLEXTIME_SUBMITTED
          : NOTIFICATION_SOURCE.HR_LEAVE_SUBMITTED,
      sourceId: input.requestId,
    });
  } catch {
    /* Antrag bleibt gültig */
  }
}

export async function notifyHrLeaveDecided(input: {
  tenantId: string;
  actorUserId: string;
  requestId: string;
  kind: "leave" | "flextime";
  approved: boolean;
  employeeId?: string | null;
  employeeUserId?: string | null;
}): Promise<void> {
  try {
    const service = await createServiceRoleClient();
    const employeeUserId =
      input.employeeUserId?.trim() ||
      (await lookupEmployeeUserId(service, input.tenantId, input.employeeId));
    if (!employeeUserId || employeeUserId === input.actorUserId) return;
    const copy = leaveDecisionCopy({ kind: input.kind, approved: input.approved });
    await createInAppNotifications(service, {
      tenantId: input.tenantId,
      userIds: [employeeUserId],
      category: copy.category,
      title: copy.title,
      body: copy.body,
      link: Routes.selfService.leave,
      sourceType:
        input.kind === "flextime"
          ? NOTIFICATION_SOURCE.HR_FLEXTIME_DECIDED
          : NOTIFICATION_SOURCE.HR_LEAVE_DECIDED,
      sourceId: input.requestId,
    });
  } catch {
    /* Entscheidung bleibt gültig */
  }
}
