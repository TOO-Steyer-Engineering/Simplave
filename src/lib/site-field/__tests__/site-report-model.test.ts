import { describe, expect, it } from "vitest";

import {
  buildSiteReportModel,
  DEFAULT_REPORT_MAIL_SUBJECT,
  fillReportMailTemplate,
  type SiteReportInput,
} from "../site-report-model";

const TZ = "Europe/Berlin";

function base(over: Partial<SiteReportInput> = {}): SiteReportInput {
  return {
    logDate: "2026-10-27",
    timeZone: TZ,
    ownCompany: "Muster Bau GmbH",
    entries: [],
    segments: [],
    rooms: { s4: { room: "1.04 Großraum", trade: "Trockenbau", percent: 50 } },
    phasesDone: [],
    openTasks: [],
    externalCrew: [],
    hiddenParts: [],
    excludedPhotoIds: [],
    weather: null,
    workHours: null,
    note: "",
    now: "2026-10-27T16:00:00Z",
    ...over,
  };
}

describe("buildSiteReportModel", () => {
  it("rechnet Personal aus der Stempeluhr und nimmt Fremdfirmen dazu", () => {
    const model = buildSiteReportModel(
      base({
        segments: [
          { employeeId: "a", employeeName: "A", startedAt: "2026-10-27T06:00:00Z", endedAt: "2026-10-27T10:00:00Z" },
          { employeeId: "a", employeeName: "A", startedAt: "2026-10-27T10:30:00Z", endedAt: "2026-10-27T14:30:00Z" },
          { employeeId: "b", employeeName: "B", startedAt: "2026-10-27T07:00:00Z", endedAt: null },
        ],
        externalCrew: [{ company: "Kern Bau", trade: "Trockenbau", persons: 3 }, { company: " ", trade: "", persons: 2 }],
      }),
    );
    expect(model.crew).toEqual([
      { company: "Muster Bau GmbH", trade: "", persons: 2, hours: 17, own: true },
      { company: "Kern Bau", trade: "Trockenbau", persons: 3, hours: null, own: false },
    ]);
    expect(model.crewTotal).toBe(5);
    expect(model.workHours).toBe("07:00–17:00");
  });

  it("nummeriert Arbeiten mit Foto oder Raum, trennt Behinderungen ab und nimmt Fotos heraus", () => {
    const model = buildSiteReportModel(
      base({
        entries: [
          { id: "e2", occurredAt: "2026-10-27T08:42:00Z", category: "event", text: "Ständerwerk Achse C", weather: null, trade: null, sectionId: "s4", photos: [{ id: "p2", path: "x/p2.jpg", name: "p2.jpg" }, { id: "p3", path: "x/p3.jpg", name: "p3.jpg" }] },
          { id: "e1", occurredAt: "2026-10-27T06:30:00Z", category: "event", text: "Beton angeliefert", weather: "14 °C, bewölkt", trade: "Rohbau", sectionId: null, photos: [{ id: "p1", path: "x/p1.jpg", name: "p1.jpg" }] },
          { id: "e3", occurredAt: "2026-10-27T09:05:00Z", category: "obstruction", text: "Estrich nicht begehbar", weather: null, trade: null, sectionId: null, photos: [] },
          { id: "e4", occurredAt: "2026-10-27T11:00:00Z", category: "event", text: "Aufgeräumt", weather: null, trade: null, sectionId: null, photos: [] },
        ],
        excludedPhotoIds: ["p3"],
      }),
    );
    expect(model.weather).toBe("14 °C, bewölkt");
    expect(model.works.map((w) => [w.no, w.time, w.room, w.text])).toEqual([
      [1, "07:30", null, "Beton angeliefert"],
      [2, "09:42", "1.04 Großraum", "Ständerwerk Achse C"],
      [null, "12:00", null, "Aufgeräumt"],
    ]);
    expect(model.obstructions).toEqual([{ time: "10:05", room: null, text: "Estrich nicht begehbar" }]);
    expect(model.photos.map((p) => [p.id, p.no])).toEqual([["p1", 1], ["p2", 2]]);
    expect(model.photosAvailable).toBe(3);
  });

  it("zeigt heute fertige Phasen als Arbeit und Fortschritt, neue Aufgaben des Tages getrennt", () => {
    const model = buildSiteReportModel(
      base({
        phasesDone: [
          { sectionId: "s4", name: "Dämmung", completedAt: "2026-10-27T13:00:00Z" },
          { sectionId: "s4", name: "Ständerwerk", completedAt: "2026-10-26T13:00:00Z" },
        ],
        openTasks: [
          { id: "t1", title: "Revisionsöffnung fehlt", sectionId: "s4", assignee: "Kern Bau", dueDate: "2026-10-30", createdAt: "2026-10-27T09:00:00Z" },
          { id: "t2", title: "Freigabe Estrich", sectionId: null, assignee: null, dueDate: null, createdAt: "2026-10-20T09:00:00Z" },
        ],
      }),
    );
    expect(model.works).toEqual([{ sourceId: "s4:Dämmung", no: null, time: "14:00", room: "1.04 Großraum", trade: "Trockenbau", text: "Dämmung", phaseDone: true }]);
    expect(model.progress).toEqual([{ room: "1.04 Großraum", trade: "Trockenbau", phase: "Dämmung", percent: 50 }]);
    expect(model.newTasks.map((t) => [t.no, t.title])).toEqual([[1, "Revisionsöffnung fehlt"]]);
    expect(model.openTasks).toHaveLength(2);
  });

  it("blendet ausgeblendete Teile aus und meldet einen leeren Tag", () => {
    const model = buildSiteReportModel(base({ hiddenParts: ["photos", "plan"] }));
    expect(model.parts.photos).toBe(false);
    expect(model.parts.crew).toBe(true);
    expect(model.isEmpty).toBe(true);
  });
});

describe("Mailtext", () => {
  it("füllt die Platzhalter", () => {
    expect(
      fillReportMailTemplate(DEFAULT_REPORT_MAIL_SUBJECT, { nummer: "23", datum: "27.10.2026", projekt: "Neubau Lindenhof" }),
    ).toBe("Bautagesbericht Nr. 23 vom 27.10.2026 – Neubau Lindenhof");
  });
});
