import { describe, expect, it } from "vitest";

import {
  detectOnlineMeetingKind,
  extractOnlineMeetingUrl,
  isUsableOnlineMeetingUrl,
  onlineMeetingBodyHtml,
  onlineMeetingCopy,
  onlineMeetingDisplayHost,
  PENDING_TEAMS_MEETING,
  resolveStoredOnlineMeetingUrl,
} from "@/lib/mail/online-meeting-url";

describe("extractOnlineMeetingUrl", () => {
  it("finds Teams join links in HTML", () => {
    const html =
      '<a href="https://teams.microsoft.com/l/meetup-join/19%3ameeting_abc%40thread.v2/0?context=%7b%22Tid%22%3a%22x%22%7d">Join</a>';
    expect(extractOnlineMeetingUrl(html)).toContain("teams.microsoft.com/l/meetup-join/");
  });

  it("decodes &amp; and ignores missing", () => {
    expect(
      extractOnlineMeetingUrl(
        "https://teams.microsoft.com/l/meetup-join/19%3ameeting_x%40thread.v2/0?a=1&amp;b=2",
      ),
    ).toContain("a=1&b=2");
    expect(extractOnlineMeetingUrl(null, "", "no link")).toBeNull();
  });
});

describe("isUsableOnlineMeetingUrl", () => {
  it("akzeptiert https-Links und lehnt Platzhalter ab", () => {
    expect(isUsableOnlineMeetingUrl("https://zoom.us/j/123")).toBe(true);
    expect(isUsableOnlineMeetingUrl(PENDING_TEAMS_MEETING)).toBe(false);
    expect(isUsableOnlineMeetingUrl("javascript:alert(1)")).toBe(false);
    expect(isUsableOnlineMeetingUrl("")).toBe(false);
  });
});

describe("resolveStoredOnlineMeetingUrl", () => {
  it("speichert einen eingefügten Link und sonst pending-teams", () => {
    expect(
      resolveStoredOnlineMeetingUrl({
        isOnlineMeeting: true,
        meetingUrl: "https://teams.microsoft.com/l/meetup-join/abc",
      }),
    ).toBe("https://teams.microsoft.com/l/meetup-join/abc");
    expect(resolveStoredOnlineMeetingUrl({ isOnlineMeeting: true, meetingUrl: "  " })).toBe(
      PENDING_TEAMS_MEETING,
    );
    expect(resolveStoredOnlineMeetingUrl({ isOnlineMeeting: false })).toBeNull();
  });
});

describe("detectOnlineMeetingKind", () => {
  it("erkennt Teams, Zoom, Meet und Webex am Host", () => {
    expect(detectOnlineMeetingKind("https://teams.microsoft.com/l/meetup-join/abc")).toBe("teams");
    expect(detectOnlineMeetingKind("https://teams.cloud.microsoft/l/meetup-join/abc")).toBe("teams");
    expect(detectOnlineMeetingKind("https://us02web.zoom.us/j/123?pwd=abc")).toBe("zoom");
    expect(detectOnlineMeetingKind("https://meet.google.com/abc-defg-hij")).toBe("meet");
    expect(detectOnlineMeetingKind("https://firma.webex.com/meet/ada")).toBe("webex");
    expect(detectOnlineMeetingKind("https://besprechung.example/join/1")).toBeNull();
    expect(detectOnlineMeetingKind("pending-teams")).toBeNull();
  });

  it("liefert Anbieter-Texte und sonst den Host", () => {
    expect(onlineMeetingCopy("https://zoom.us/j/1").joinKey).toBe("mail.calendar.joinZoom");
    expect(onlineMeetingCopy("https://zoom.us/j/1").providerKey).toBe("mail.calendar.providerZoom");
    expect(onlineMeetingCopy("https://besprechung.example/join").providerKey).toBeNull();
    expect(onlineMeetingDisplayHost("https://www.besprechung.example/join/1")).toBe(
      "besprechung.example",
    );
  });
});

describe("onlineMeetingBodyHtml", () => {
  it("bettet den Link als Anker ein und escaped Attribute", () => {
    expect(onlineMeetingBodyHtml('https://meet.example/"onclick', "Teilnehmen")).toBe(
      '<p><a href="https://meet.example/%22onclick">Teilnehmen</a></p>',
    );
  });
});
