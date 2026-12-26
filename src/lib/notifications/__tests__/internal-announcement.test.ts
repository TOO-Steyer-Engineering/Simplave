import { describe, expect, it } from "vitest";
import {
  prepareInternalAnnouncement,
  resolveInternalAnnouncementRecipients,
  sanitizeInternalAnnouncementLink,
} from "@/lib/notifications/internal-announcement";

describe("sanitizeInternalAnnouncementLink", () => {
  it("leerer Link ist optional", () => {
    expect(sanitizeInternalAnnouncementLink("  ")).toEqual({ ok: true, link: null });
  });

  it("akzeptiert interne Pfade", () => {
    expect(sanitizeInternalAnnouncementLink("/dashboard/hr/hr-core-employees/abc")).toEqual({
      ok: true,
      link: "/dashboard/hr/hr-core-employees/abc",
    });
  });

  it("lehnt externe und relative Protokoll-Pfade ab", () => {
    expect(sanitizeInternalAnnouncementLink("https://example.com")).toEqual({ ok: false });
    expect(sanitizeInternalAnnouncementLink("//evil.test/x")).toEqual({ ok: false });
    expect(sanitizeInternalAnnouncementLink("dashboard/x")).toEqual({ ok: false });
  });
});

describe("resolveInternalAnnouncementRecipients", () => {
  it("nimmt ausgewählte Mandantenmitglieder ohne den Absender", () => {
    expect(
      resolveInternalAnnouncementRecipients({
        actorUserId: "me",
        scope: "selected",
        selectedUserIds: ["a", "me", "stranger"],
        tenantMemberIds: ["me", "a", "b"],
      }),
    ).toEqual(["a"]);
  });

  it("nimmt alle Mandantenmitglieder ohne den Absender", () => {
    expect(
      resolveInternalAnnouncementRecipients({
        actorUserId: "me",
        scope: "tenant",
        selectedUserIds: [],
        tenantMemberIds: ["me", "a", "b"],
      }),
    ).toEqual(["a", "b"]);
  });
});

describe("prepareInternalAnnouncement", () => {
  it("fordert Betreff und Empfänger", () => {
    expect(
      prepareInternalAnnouncement({
        actorUserId: "me",
        tenantMemberIds: ["me", "a"],
        title: "  ",
        scope: "selected",
        selectedUserIds: ["a"],
      }).ok,
    ).toBe(false);

    expect(
      prepareInternalAnnouncement({
        actorUserId: "me",
        tenantMemberIds: ["me", "a"],
        title: "Hallo",
        scope: "selected",
        selectedUserIds: ["me"],
      }),
    ).toEqual({ ok: false, error: "recipients_required" });
  });

  it("bereitet Titel, Text und Link für den Versand vor", () => {
    expect(
      prepareInternalAnnouncement({
        actorUserId: "me",
        tenantMemberIds: ["me", "a"],
        title: "  Neuer Kollege  ",
        body: " Bitte begrüßen. ",
        link: "/dashboard/hr/hr-core-employees/x",
        scope: "tenant",
        selectedUserIds: [],
      }),
    ).toEqual({
      ok: true,
      value: {
        title: "Neuer Kollege",
        body: "Bitte begrüßen.",
        link: "/dashboard/hr/hr-core-employees/x",
        userIds: ["a"],
      },
    });
  });
});
