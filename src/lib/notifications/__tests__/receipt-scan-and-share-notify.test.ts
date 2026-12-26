import { describe, expect, it } from "vitest";
import { receiptScanNotificationCopy } from "@/lib/notifications/receipt-scan-notify";
import { invoiceProjectApprovalCopy } from "@/lib/notifications/invoice-project-approval-notify";
import { shouldNotifyFileShareRecipient } from "@/lib/notifications/files-share-notify";

describe("receiptScanNotificationCopy", () => {
  it("mappt Status auf Kategorie und Text", () => {
    expect(receiptScanNotificationCopy("ready").category).toBe("INFO");
    expect(receiptScanNotificationCopy("needs_review").category).toBe("ACTION");
    expect(receiptScanNotificationCopy("failed").category).toBe("WARNING");
  });
});

describe("invoiceProjectApprovalCopy", () => {
  it("unterscheidet pending, approved und rejected", () => {
    expect(invoiceProjectApprovalCopy("pending").category).toBe("APPROVAL");
    expect(invoiceProjectApprovalCopy("approved").category).toBe("INFO");
    expect(invoiceProjectApprovalCopy("rejected").category).toBe("WARNING");
  });
});

describe("shouldNotifyFileShareRecipient", () => {
  it("benachrichtigt nur den Empfänger, nicht den Actor", () => {
    expect(shouldNotifyFileShareRecipient({ actorUserId: "a", recipientUserId: "b" })).toBe(true);
    expect(shouldNotifyFileShareRecipient({ actorUserId: "a", recipientUserId: "a" })).toBe(false);
    expect(shouldNotifyFileShareRecipient({ actorUserId: "a", recipientUserId: null })).toBe(false);
  });
});
