import { describe, expect, it } from "vitest";
import {
  resolveMailAccountNotifyUserIds,
  shouldNotifyInboundMail,
} from "@/lib/notifications/mail-inbound-notify";

describe("shouldNotifyInboundMail", () => {
  it("nur bei neuer Inbox-Inbound-Mail", () => {
    expect(shouldNotifyInboundMail({ isNew: true, direction: "inbound", folderRole: "inbox" })).toBe(true);
    expect(shouldNotifyInboundMail({ isNew: false, direction: "inbound", folderRole: "inbox" })).toBe(false);
    expect(shouldNotifyInboundMail({ isNew: true, direction: "outbound", folderRole: "inbox" })).toBe(false);
    expect(shouldNotifyInboundMail({ isNew: true, direction: "inbound", folderRole: "sent" })).toBe(false);
  });
});

describe("resolveMailAccountNotifyUserIds", () => {
  it("schneidet ACL mit Mail-Rechten", () => {
    expect(
      resolveMailAccountNotifyUserIds({
        createdBy: "owner",
        shareWithAllUsers: false,
        memberUserIds: ["member", "stranger"],
        mailPermissionUserIds: ["owner", "member", "other-reader"],
      }),
    ).toEqual(["owner", "member"]);
  });

  it("bei share_with_all_users alle Mail-Berechtigten", () => {
    expect(
      resolveMailAccountNotifyUserIds({
        createdBy: "owner",
        shareWithAllUsers: true,
        memberUserIds: [],
        mailPermissionUserIds: ["a", "b"],
      }),
    ).toEqual(["a", "b"]);
  });
});
