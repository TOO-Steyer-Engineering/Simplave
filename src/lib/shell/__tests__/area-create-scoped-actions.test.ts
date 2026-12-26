/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import { filterAreaCreateActions } from "../filter-area-create-actions";
import {
  AREA_CREATE_ACTIONS,
  getAreaCreateActions,
  getLandingCreateActions,
} from "../area-create-registry";

describe("Area-Create bereichsbezogen", () => {
  it("legt Vertrieb inkl. Lead an, Finanzen ohne Lead", () => {
    const vertrieb = getAreaCreateActions("vertrieb").map((a) => a.id);
    expect(vertrieb).toContain("crm.lead");
    expect(vertrieb).toContain("vertrieb.order");
    expect(getAreaCreateActions("finanzen").map((a) => a.id)).not.toContain("crm.lead");
  });

  it("Vertrieb-Erstellen enthält Belege der Hub-Tabs (ohne Offene Posten)", () => {
    const vertrieb = getAreaCreateActions("vertrieb").map((a) => a.id);
    expect(vertrieb).toEqual(
      expect.arrayContaining([
        "vertrieb.offer",
        "vertrieb.order",
        "finanzen.deliveryNote",
        "finanzen.invoice",
        "finanzen.creditNote",
        "finanzen.dunning",
      ]),
    );
    expect(vertrieb).not.toContain("finanzen.accountsPayable");
    const finanzen = getAreaCreateActions("finanzen").map((a) => a.id);
    expect(finanzen).not.toContain("finanzen.invoice");
    expect(finanzen).not.toContain("finanzen.deliveryNote");
    expect(finanzen).toContain("finanzen.accountsPayable");
  });

  it("Personal bündelt Mitarbeiter- und Payroll-Erstellen modulweit", () => {
    expect(getAreaCreateActions("personal").map((a) => a.id)).toEqual([
      "personal.employee",
      "personal.payrollPeriod",
      "personal.payrollAllowance",
    ]);
  });

  it("Dateien, Wiki, Mail und Kalender haben eigene Aktionen", () => {
    expect(getAreaCreateActions("dateien").map((a) => a.id)).toEqual([
      "dateien.upload",
      "dateien.folder",
      "dateien.word",
      "dateien.sheet",
      "dateien.slides",
      "dateien.markdown",
    ]);
    expect(getAreaCreateActions("wiki").map((a) => a.id)).toEqual(["wiki.note", "wiki.folder"]);
    expect(getAreaCreateActions("mail").map((a) => a.id)).toEqual([
      "mail.compose",
      "mail.event",
      "aufgaben.create",
    ]);
    expect(getAreaCreateActions("kalender").map((a) => a.id)).toEqual([
      "mail.compose",
      "kalender.event",
      "aufgaben.create",
    ]);
    expect(getAreaCreateActions("aufgaben").map((a) => a.id)).toEqual(["aufgaben.create"]);
  });

  it("Alltags-Create-Aktionen hängen am Schreibrecht des Mitarbeiters", () => {
    const byId = (id: string) =>
      AREA_CREATE_ACTIONS.filter((action) => action.id === id).map((action) => [
        ...action.permissionAnyOf,
      ]);

    expect(byId("mail.compose")).toEqual([
      ["mail.write", "mail.manage"],
      ["mail.write", "mail.manage"],
    ]);
    expect(byId("mail.event")).toEqual([["calendar.write", "mail.manage"]]);
    expect(byId("kalender.event")).toEqual([["calendar.write", "mail.manage"]]);
    expect(byId("wiki.note")).toEqual([["notes.write", "notes.manage"]]);
    expect(byId("wiki.folder")).toEqual([["notes.write", "notes.manage"]]);
    expect(byId("dateien.upload")).toEqual([["files.write", "files.manage"]]);
    expect(byId("projekte.project")).toEqual([["projects.write", "projects.manage"]]);
    expect(byId("crm.lead")).toEqual([["crm.write", "crm.manage"]]);
  });

  it("Heute-Landing blendet Mail, Termin, Projekt und Lead ohne Schreibrecht aus", () => {
    expect(
      filterAreaCreateActions(getLandingCreateActions(), new Set()).map((a) => a.id),
    ).toEqual(["aufgaben.create"]);
    expect(
      filterAreaCreateActions(
        getLandingCreateActions(),
        new Set(["mail.write", "calendar.write", "projects.write", "crm.write"]),
      ).map((a) => a.id),
    ).toEqual([
      "aufgaben.create",
      "mail.compose",
      "mail.event",
      "projekte.project",
      "crm.lead",
    ]);
  });

  it("Heute-Landing bietet Alltags-Aktionen ohne Rechnung", () => {
    expect(getLandingCreateActions().map((a) => a.id)).toEqual([
      "aufgaben.create",
      "mail.compose",
      "mail.event",
      "projekte.project",
      "crm.lead",
    ]);
    expect(getLandingCreateActions().map((a) => a.labelKey)).toEqual([
      "dashboard.tasks.createTitle",
      "mail.compose",
      "mail.calendar.newEvent",
      "projects.hub.newProject",
      "crm.leads.newLead",
    ]);
  });
});
