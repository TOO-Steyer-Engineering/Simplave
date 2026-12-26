import { createServiceRoleClient } from "@/lib/database/server";
import { createInAppNotifications } from "@/lib/notifications/create-in-app-notifications";
import { NOTIFICATION_SOURCE } from "@/lib/notifications/live-notification-diff";
import {
  receiptScanNotificationCopy,
  type ReceiptScanNotifyStatus,
} from "@/lib/notifications/receipt-scan-notify";
import { Routes } from "@/lib/routes";

export async function notifyReceiptScanReady(input: {
  tenantId: string;
  scanId: string;
  createdByUserId?: string | null;
  status: ReceiptScanNotifyStatus;
}): Promise<void> {
  const userId = input.createdByUserId?.trim() || null;
  if (!userId) return;
  try {
    const service = await createServiceRoleClient();
    const copy = receiptScanNotificationCopy(input.status);
    await createInAppNotifications(service, {
      tenantId: input.tenantId,
      userIds: [userId],
      category: copy.category,
      title: copy.title,
      body: copy.body,
      link: Routes.finance.receiptScan,
      sourceType: NOTIFICATION_SOURCE.FINANCE_RECEIPT_SCAN_READY,
      sourceId: input.scanId,
    });
  } catch {
    /* Scan-Status bleibt gültig */
  }
}
