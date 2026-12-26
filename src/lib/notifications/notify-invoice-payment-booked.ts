import { createServiceRoleClient } from "@/lib/database/server";
import { getUserIdsWithPermission } from "@/lib/finance/finance-steering-notification-recipients";
import { createInAppNotifications } from "@/lib/notifications/create-in-app-notifications";
import { NOTIFICATION_SOURCE } from "@/lib/notifications/live-notification-diff";
import { mergePaymentNotificationRecipients } from "@/lib/notifications/payment-notification-recipients";
import { Routes } from "@/lib/routes";

export async function notifyInvoicePaymentBooked(input: {
  tenantId: string;
  actorUserId: string;
  invoiceId: string;
  paymentId: string;
}): Promise<void> {
  const service = await createServiceRoleClient();
  const [writers, managers] = await Promise.all([
    getUserIdsWithPermission(service, input.tenantId, "finance.write"),
    getUserIdsWithPermission(service, input.tenantId, "finance.manage"),
  ]);
  const userIds = mergePaymentNotificationRecipients(input.actorUserId, writers, managers);
  await createInAppNotifications(service, {
    tenantId: input.tenantId,
    userIds,
    category: "INFO",
    title: "Zahlung verbucht",
    body: "Eine Zahlung zur Rechnung wurde erfasst.",
    link: Routes.finance.invoice(input.invoiceId),
    sourceType: NOTIFICATION_SOURCE.FINANCE_PAYMENT_BOOKED,
    sourceId: input.paymentId,
  });
}
