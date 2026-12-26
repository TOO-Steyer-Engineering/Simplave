import { describe, expect, it } from "vitest";
import {
  mailNotificationCopy,
  resolveMailAccountNotifyUserIds,
  shouldNotifyInboundMail,
} from "./inbound-mail-notify.js";

describe("shouldNotifyInboundMail", () => {
  it("only fires for new inbox inbound mail", () => {
    expect(shouldNotifyInboundMail({ isNew: true, direction: "inbound", folderRole: "inbox" })).toBe(true);
    expect(shouldNotifyInboundMail({ isNew: false, direction: "inbound", folderRole: "inbox" })).toBe(false);
  });
});

describe("resolveMailAccountNotifyUserIds", () => {
  it("intersects ACL with mail permissions", () => {
    expect(
      resolveMailAccountNotifyUserIds({
        createdBy: "owner",
        shareWithAllUsers: false,
        memberUserIds: ["member"],
        mailPermissionUserIds: ["owner", "member", "other"],
      }),
    ).toEqual(["owner", "member"]);
  });
});

describe("mailNotificationCopy", () => {
  it("falls back when from or subject is missing", () => {
    expect(mailNotificationCopy({ from: null, subject: null })).toEqual({
      title: "Neue E-Mail",
      body: "Von Unbekannt: (kein Betreff)",
    });
  });
});
