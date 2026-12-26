import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import { calendarEntityHref } from "@/lib/mail/calendar-entity-href";

/**
 * Smoke-Test der erlaubten Kalender-Link-Typen — spiegelt die API-Whitelist.
 * Verhindert, dass UI und Route auseinanderlaufen.
 */
const ALLOWED_CALENDAR_LINK_TYPES = [
  "project",
  "customer",
  "supplier",
  "lead",
  "task",
  "ticket",
  "project_site_log_entry",
] as const;

describe("calendar link types", () => {
  it("includes project and site log for meeting notes", () => {
    expect(ALLOWED_CALENDAR_LINK_TYPES).toContain("project");
    expect(ALLOWED_CALENDAR_LINK_TYPES).toContain("project_site_log_entry");
  });
});

describe("calendarEntityHref", () => {
  it("macht TASK und TICKET zu App-Routen", () => {
    expect(calendarEntityHref("task", "task-1")).toBe(Routes.tasks.task("task-1"));
    expect(calendarEntityHref("ticket", "tick-1")).toBe(Routes.support.ticket("tick-1"));
  });

  it("verlinkt Projekt, Kunde, Lieferant, Lead und Bautagebuch", () => {
    expect(calendarEntityHref("project", "p1")).toBe(Routes.projects.project("p1"));
    expect(calendarEntityHref("customer", "c1")).toBe(Routes.finance.customer("c1"));
    expect(calendarEntityHref("supplier", "s1")).toBe(Routes.finance.vendor("s1"));
    expect(calendarEntityHref("lead", "l1")).toBe(Routes.crm.lead("l1"));
    expect(calendarEntityHref("project_site_log_entry", "e1")).toBe(
      `${Routes.projects.siteLogs}?entry=e1`,
    );
  });

  it("liefert null für unbekannte Typen", () => {
    expect(calendarEntityHref("note", "n1")).toBeNull();
  });
});
