import { describe, expect, it } from "vitest";

import {
  canSendAsMailRole,
  mailAccountAccessSummaryKind,
  mailAccountEditDialogMode,
  mailAccountNeedsSelfClaim,
  mailAccountSendDenial,
  mailAccountsForCompose,
  mailAccountsForPurpose,
  matchPersonalMailboxOwner,
  normalizeAccessMembers,
  resolveAccountUseRole,
} from "@/lib/mail/account-access";

describe("resolveAccountUseRole", () => {
  const base = {
    userId: "u1",
    createdBy: "owner-1" as string | null,
    shareWithAllUsers: false,
    shareWithAllRole: "reader" as const,
    memberRole: null as "owner" | "member" | "reader" | null,
  };

  it("gives the connector owner even without a member row", () => {
    expect(resolveAccountUseRole({ ...base, userId: "owner-1" })).toBe("owner");
  });

  it("uses the member row before the all-default", () => {
    expect(
      resolveAccountUseRole({
        ...base,
        shareWithAllUsers: true,
        shareWithAllRole: "reader",
        memberRole: "member",
      }),
    ).toBe("member");
  });

  it("uses the all-default when there is no member row", () => {
    expect(
      resolveAccountUseRole({
        ...base,
        shareWithAllUsers: true,
        shareWithAllRole: "reader",
      }),
    ).toBe("reader");
  });

  it("returns null when the user is neither owner, member, nor covered by all", () => {
    expect(resolveAccountUseRole(base)).toBeNull();
  });
});

describe("canSendAsMailRole", () => {
  it("allows owner and member, not reader or none", () => {
    expect(canSendAsMailRole("owner")).toBe(true);
    expect(canSendAsMailRole("member")).toBe(true);
    expect(canSendAsMailRole("reader")).toBe(false);
    expect(canSendAsMailRole(null)).toBe(false);
  });
});

describe("normalizeAccessMembers", () => {
  it("always keeps an owner row for created_by and ignores owner in the payload", () => {
    expect(
      normalizeAccessMembers({
        createdBy: "owner-1",
        shareWithAllUsers: false,
        shareWithAllRole: "reader",
        members: [
          { userId: "owner-1", role: "member" },
          { userId: "u2", role: "reader" },
        ],
      }),
    ).toEqual([
      { userId: "owner-1", role: "owner" },
      { userId: "u2", role: "reader" },
    ]);
  });

  it("drops all-default duplicates when share-with-all is on", () => {
    expect(
      normalizeAccessMembers({
        createdBy: "owner-1",
        shareWithAllUsers: true,
        shareWithAllRole: "reader",
        members: [
          { userId: "u2", role: "reader" },
          { userId: "u3", role: "member" },
        ],
      }),
    ).toEqual([
      { userId: "owner-1", role: "owner" },
      { userId: "u3", role: "member" },
    ]);
  });
});

describe("mailAccountAccessSummaryKind", () => {
  it("maps the list hints including nobody vs connector", () => {
    expect(
      mailAccountAccessSummaryKind({
        shareWithAllUsers: false,
        shareWithAllRole: "reader",
        memberCountExcludingOwner: 0,
        createdBy: "u1",
        currentUserId: "u1",
      }),
    ).toBe("onlyYou");
    expect(
      mailAccountAccessSummaryKind({
        shareWithAllUsers: false,
        shareWithAllRole: "reader",
        memberCountExcludingOwner: 0,
        createdBy: null,
        currentUserId: "u1",
      }),
    ).toBe("nobody");
    expect(
      mailAccountAccessSummaryKind({
        shareWithAllUsers: false,
        shareWithAllRole: "reader",
        memberCountExcludingOwner: 0,
        createdBy: "owner-1",
        currentUserId: "u1",
      }),
    ).toBe("onlyConnector");
    expect(
      mailAccountAccessSummaryKind({
        shareWithAllUsers: true,
        shareWithAllRole: "reader",
        memberCountExcludingOwner: 0,
      }),
    ).toBe("allRead");
    expect(
      mailAccountAccessSummaryKind({
        shareWithAllUsers: true,
        shareWithAllRole: "member",
        memberCountExcludingOwner: 2,
      }),
    ).toBe("allSend");
    expect(
      mailAccountAccessSummaryKind({
        shareWithAllUsers: false,
        shareWithAllRole: "reader",
        memberCountExcludingOwner: 3,
      }),
    ).toBe("people");
  });
});

describe("mailAccountSendDenial", () => {
  it("maps missing access to 404 and reader to 403", () => {
    expect(mailAccountSendDenial(null)).toBe(404);
    expect(mailAccountSendDenial("reader")).toBe(403);
    expect(mailAccountSendDenial("member")).toBeNull();
    expect(mailAccountSendDenial("owner")).toBeNull();
  });
});

describe("mailAccountsForPurpose", () => {
  it("hides foreign private accounts from use lists but keeps them for manage", () => {
    const accounts = [
      { id: "mine", use_role: "owner" as const },
      { id: "shared-all", use_role: "reader" as const },
      { id: "foreign", use_role: null },
    ];
    expect(mailAccountsForPurpose(accounts, "use").map((a) => a.id)).toEqual(["mine", "shared-all"]);
    expect(mailAccountsForPurpose(accounts, "manage").map((a) => a.id)).toEqual([
      "mine",
      "shared-all",
      "foreign",
    ]);
  });

  it("includes all-shared accounts without a member row on the use list (agenda)", () => {
    const role = resolveAccountUseRole({
      userId: "u2",
      createdBy: "owner-1",
      shareWithAllUsers: true,
      shareWithAllRole: "reader",
      memberRole: null,
    });
    expect(mailAccountsForPurpose([{ id: "all-box", use_role: role }], "use")).toHaveLength(1);
  });
});

describe("mailAccountsForCompose", () => {
  it("keeps only send roles on active or pending accounts", () => {
    expect(
      mailAccountsForCompose([
        { status: "active", use_role: "owner" as const },
        { status: "active", use_role: "reader" as const },
        { status: "pending", use_role: "member" as const },
        { status: "disabled", use_role: "owner" as const },
      ]),
    ).toEqual([
      { status: "active", use_role: "owner" },
      { status: "pending", use_role: "member" },
    ]);
  });
});

describe("mailAccountEditDialogMode", () => {
  it("opens settings form for oauth providers instead of reconnect", () => {
    expect(mailAccountEditDialogMode("microsoft365_graph")).toBe("form");
    expect(mailAccountEditDialogMode("google_gmail")).toBe("form");
    expect(mailAccountEditDialogMode("imap_smtp")).toBe("form");
  });
});

describe("mailAccountNeedsSelfClaim", () => {
  it("is true only when the current user has no use role", () => {
    expect(mailAccountNeedsSelfClaim({ use_role: null })).toBe(true);
    expect(mailAccountNeedsSelfClaim({ use_role: undefined })).toBe(true);
    expect(mailAccountNeedsSelfClaim({ use_role: "owner" })).toBe(false);
    expect(mailAccountNeedsSelfClaim({ use_role: "reader" })).toBe(false);
  });
});

describe("matchPersonalMailboxOwner", () => {
  const max = {
    id: "u-max",
    emails: ["max@mustermann-engineering.example"],
    names: ["Max Mustermann"],
  };
  const dana = {
    id: "u-dana",
    emails: ["dana@mustermann-engineering.example"],
    names: ["Dana Beispiel"],
  };

  it("matches a unique mailbox email to the login profile", () => {
    expect(
      matchPersonalMailboxOwner({
        accountEmail: "Max@Mustermann-Engineering.example",
        accountDisplayName: "Posteingang",
        candidates: [max, dana],
      }),
    ).toBe("u-max");
  });

  it("matches a unique display name when emails differ", () => {
    expect(
      matchPersonalMailboxOwner({
        accountEmail: "info@mustermann-engineering.example",
        accountDisplayName: "Max Mustermann",
        candidates: [max, dana],
      }),
    ).toBe("u-max");
  });

  it("matches email local-part to a unique person name", () => {
    expect(
      matchPersonalMailboxOwner({
        accountEmail: "max.mustermann@mailbox.example",
        accountDisplayName: null,
        candidates: [max, dana],
      }),
    ).toBe("u-max");
  });

  it("returns null when two people match or nobody matches", () => {
    expect(
      matchPersonalMailboxOwner({
        accountEmail: "shared@mustermann-engineering.example",
        accountDisplayName: "Max Mustermann",
        candidates: [max, { ...dana, names: ["Max Mustermann"] }],
      }),
    ).toBeNull();
    expect(
      matchPersonalMailboxOwner({
        accountEmail: "nobody@example.com",
        accountDisplayName: "Unbekannt",
        candidates: [max, dana],
      }),
    ).toBeNull();
  });
});
