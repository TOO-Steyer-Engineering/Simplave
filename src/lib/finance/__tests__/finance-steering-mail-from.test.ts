import { describe, expect, it } from "vitest";
import type { MailUseRole } from "@/lib/mail/account-access";
import {
  financeSteeringNotificationFromAccounts,
  parseFinanceSteeringFromEmailAccountId,
  pickFinanceSteeringMailFrom,
} from "../finance-steering-mail-from";

describe("parseFinanceSteeringFromEmailAccountId", () => {
  it("accepts a uuid and rejects empty or garbage", () => {
    expect(parseFinanceSteeringFromEmailAccountId("a1b2c3d4-e5f6-7890-abcd-ef1234567890")).toBe(
      "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    );
    expect(parseFinanceSteeringFromEmailAccountId("")).toBeNull();
    expect(parseFinanceSteeringFromEmailAccountId("  ")).toBeNull();
    expect(parseFinanceSteeringFromEmailAccountId("not-a-uuid")).toBeNull();
  });
});

describe("pickFinanceSteeringMailFrom", () => {
  it("prefers the connected mailbox over the env fallback", () => {
    expect(
      pickFinanceSteeringMailFrom({
        accountEmail: "  office@firma.de ",
        envFrom: "noreply@erp.example",
      }),
    ).toBe("office@firma.de");
  });

  it("falls back to env when no mailbox is selected", () => {
    expect(
      pickFinanceSteeringMailFrom({
        accountEmail: null,
        envFrom: "noreply@erp.example",
      }),
    ).toBe("noreply@erp.example");
    expect(pickFinanceSteeringMailFrom({ accountEmail: "", envFrom: "" })).toBeNull();
  });
});

describe("financeSteeringNotificationFromAccounts", () => {
  const acc = (
    id: string,
    status: string,
    use_role: MailUseRole | null,
  ) => ({ id, status, use_role, email_address: `${id}@x.de` });

  it("only lists active mailboxes the user may send as", () => {
    const listed = financeSteeringNotificationFromAccounts([
      acc("owner", "active", "owner"),
      acc("member", "active", "member"),
      acc("reader", "active", "reader"),
      acc("pending", "pending", "owner"),
      acc("disabled", "disabled", "owner"),
      acc("nobody", "active", null),
    ]);
    expect(listed.map((a) => a.id)).toEqual(["owner", "member"]);
  });
});
