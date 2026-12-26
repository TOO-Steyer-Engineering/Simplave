import { createServiceRoleClient } from "@/lib/database/server";
import { getUserIdsWithPermission } from "@/lib/finance/finance-steering-notification-recipients";
import {
  FINANCE_INVOICE_PROJECT_APPROVAL_ELIGIBLE_MEMBER_ROLES,
  isProjectApprovalEligibleMemberRole,
} from "@/lib/finance/finance-invoice-project-approval";
import { createInAppNotifications } from "@/lib/notifications/create-in-app-notifications";
import { invoiceProjectApprovalCopy } from "@/lib/notifications/invoice-project-approval-notify";
import { NOTIFICATION_SOURCE } from "@/lib/notifications/live-notification-diff";
import { excludeActor, notificationSourceUuid } from "@/lib/notifications/notification-source-id";
import { Routes } from "@/lib/routes";

export async function notifyInvoiceProjectApprovalNeeded(input: {
  tenantId: string;
  actorUserId: string;
  invoiceId: string;
  projectId: string;
}): Promise<void> {
  try {
    const service = await createServiceRoleClient();
    const { data: members } = await service
      .from("project_members")
      .select("employee_id, member_role")
      .eq("tenant_id", input.tenantId)
      .eq("project_id", input.projectId)
      .in("member_role", [...FINANCE_INVOICE_PROJECT_APPROVAL_ELIGIBLE_MEMBER_ROLES]);
    const employeeIds = [
      ...new Set(
        (members ?? [])
          .filter((row) => isProjectApprovalEligibleMemberRole(String(row.member_role ?? "")))
          .map((row) => String(row.employee_id ?? ""))
          .filter(Boolean),
      ),
    ];
    if (employeeIds.length === 0) return;
    const { data: employees } = await service
      .from("hr_core_employees")
      .select("id, user_id")
      .eq("tenant_id", input.tenantId)
      .in("id", employeeIds);
    const userIds = excludeActor(
      (employees ?? []).map((row) => String(row.user_id ?? "")).filter(Boolean),
      input.actorUserId,
    );
    if (userIds.length === 0) return;
    const copy = invoiceProjectApprovalCopy("pending");
    await createInAppNotifications(service, {
      tenantId: input.tenantId,
      userIds,
      category: copy.category,
      title: copy.title,
      body: copy.body,
      link: Routes.finance.invoice(input.invoiceId),
      sourceType: NOTIFICATION_SOURCE.FINANCE_INVOICE_PROJECT_APPROVAL,
      sourceId: notificationSourceUuid(input.invoiceId, "pending"),
    });
  } catch {
    /* Projektbezug bleibt gültig */
  }
}

export async function notifyInvoiceProjectApprovalDecided(input: {
  tenantId: string;
  actorUserId: string;
  invoiceId: string;
  decision: "approve" | "reject";
}): Promise<void> {
  try {
    const service = await createServiceRoleClient();
    const [writers, managers] = await Promise.all([
      getUserIdsWithPermission(service, input.tenantId, "finance.write"),
      getUserIdsWithPermission(service, input.tenantId, "finance.manage"),
    ]);
    const userIds = excludeActor([...writers, ...managers], input.actorUserId);
    if (userIds.length === 0) return;
    const state = input.decision === "approve" ? "approved" : "rejected";
    const copy = invoiceProjectApprovalCopy(state);
    await createInAppNotifications(service, {
      tenantId: input.tenantId,
      userIds,
      category: copy.category,
      title: copy.title,
      body: copy.body,
      link: Routes.finance.invoice(input.invoiceId),
      sourceType: NOTIFICATION_SOURCE.FINANCE_INVOICE_PROJECT_APPROVAL,
      sourceId: notificationSourceUuid(input.invoiceId, state),
    });
  } catch {
    /* Entscheidung bleibt gültig */
  }
}
