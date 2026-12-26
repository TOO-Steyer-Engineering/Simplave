import { describe, expect, it } from "vitest";

import { resolveMailAccountSyncMode } from "@/lib/mail/default-mail-sync-mode";

describe("resolveMailAccountSyncMode", () => {
  it("imap_smtp ohne explicit → push", () => {
    expect(resolveMailAccountSyncMode("imap_smtp")).toBe("push");
  });

  it("ews ohne explicit → push", () => {
    expect(resolveMailAccountSyncMode("ews")).toBe("push");
  });

  it("microsoft365_graph mit explicit push → polling", () => {
    expect(resolveMailAccountSyncMode("microsoft365_graph", "push")).toBe("polling");
  });

  it("google_gmail ohne explicit → polling", () => {
    expect(resolveMailAccountSyncMode("google_gmail")).toBe("polling");
  });

  it("imap_smtp mit explicit polling → polling", () => {
    expect(resolveMailAccountSyncMode("imap_smtp", "polling")).toBe("polling");
  });

  it("microsoft365_graph mit explicit manual → manual", () => {
    expect(resolveMailAccountSyncMode("microsoft365_graph", "manual")).toBe("manual");
  });
});
