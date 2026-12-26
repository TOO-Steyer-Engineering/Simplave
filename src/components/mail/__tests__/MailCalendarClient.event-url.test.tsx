import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { withSearchParam } from "@/lib/url/with-search-param";
import { focusDateFromEventStart } from "@/lib/mail/calendar-event-share";

const clientSource = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../MailCalendarClient.tsx"),
  "utf8",
);

describe("MailCalendarClient event URL", () => {
  it("füllt den Viewport ohne Page-Subheader-Leiste", () => {
    expect(clientSource).toContain("ListBrowsePageFrame");
    expect(clientSource).toContain("useLockShellScroll(true, calendarShellRef)");
    expect(clientSource).not.toContain("ShellPageTitle");
    expect(clientSource).not.toContain("max-h-full");
  });

  it("liest und schreibt den event-Query-Param", () => {
    expect(clientSource).toContain('searchParams.get("event")');
    expect(clientSource).toContain('withSearchParam(pathname, searchParams.toString(), "event"');
    expect(clientSource).toContain("focusDateFromEventStart");
    expect(clientSource).toContain("/api/calendar/events/");
  });

  it("setzt das Fokusdatum aus dem Event-Start", () => {
    const focus = focusDateFromEventStart("2026-09-07T08:00:00.000Z");
    expect(focus.getHours()).toBe(0);
    expect(withSearchParam("/dashboard/mail/calendar", "", "event", "evt-1")).toBe(
      "/dashboard/mail/calendar?event=evt-1",
    );
    expect(withSearchParam("/dashboard/mail/calendar", "event=evt-1", "event", null)).toBe(
      "/dashboard/mail/calendar",
    );
  });

  it("öffnet neu angelegte Termine über onCreated", () => {
    expect(clientSource).toContain("onCreated={(createdId)");
    expect(clientSource).toContain("if (createdId) selectEvent(createdId)");
  });

  it("selectEvent setzt eventDeepLinkRef vor replaceEventQuery (kein Deeplink-Refetch)", () => {
    const selectEventMatch = clientSource.match(
      /const selectEvent = React\.useCallback\(\s*\(eventId: string \| null\) => \{([\s\S]*?)\},\s*\[replaceEventQuery\],\s*\);/,
    );
    expect(selectEventMatch).not.toBeNull();
    const body = selectEventMatch![1];
    expect(body).toContain("eventDeepLinkRef.current = eventId");
    expect(body.indexOf("eventDeepLinkRef")).toBeLessThan(body.indexOf("replaceEventQuery"));
  });
});
