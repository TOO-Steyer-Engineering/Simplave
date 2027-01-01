import { describe, expect, it } from "vitest";
import { buildPunchHistory } from "@/lib/hr/punch-history";
import { groupSegmentsByDayCustomerProject } from "@/lib/self-service/timesheet-grouping";
import { buildTimesheetPdfModel } from "@/lib/self-service/timesheet-pdf-model";
import type { SegmentForTimesheet } from "@/lib/self-service/timesheet-types";

// Winterzeit: 06:30–18:00 in Berlin/Wien sind 05:30–17:00 UTC.
const work: SegmentForTimesheet = {
  id: "w1",
  workDate: "2026-12-14",
  startedAt: "2026-12-14T05:30:00.000Z",
  endedAt: "2026-12-14T17:00:00.000Z",
  segmentType: "PROJECT",
  projectId: "p1",
  projectName: "Musterprojekt",
  customerId: "c1",
  customerName: "Kunde A",
  note: null,
  origin: "manual",
  sessionId: "s1",
  workLineId: null,
  workLineTitle: null,
};

describe("Uhrzeiten in der Zeitzone der Firma", () => {
  it("Stundenzettel zeigt die eingetragenen Zeiten, nicht UTC", () => {
    const model = buildTimesheetPdfModel({
      groups: groupSegmentsByDayCustomerProject([work]),
      scope: "customer",
      customerId: "c1",
      employeeName: "Erika Beispiel",
      customerName: "Kunde A",
      periodYear: 2026,
      periodMonth: 12,
      version: 1,
      locale: "de",
      footerDate: "31.12.2026",
      timeZone: "Europe/Berlin",
    });
    if ("error" in model) throw new Error(model.error);
    expect(model.lines[0].startLabel).toBe("06:30");
    expect(model.lines[0].endLabel).toBe("18:00");
  });

  it("Sommerzeit: zwei Stunden Versatz", () => {
    const summer = { ...work, workDate: "2026-07-14", startedAt: "2026-07-14T04:30:00.000Z", endedAt: "2026-07-14T16:00:00.000Z" };
    const model = buildTimesheetPdfModel({
      groups: groupSegmentsByDayCustomerProject([summer]),
      scope: "month",
      customerId: "",
      employeeName: "Erika Beispiel",
      customerName: "Alle",
      periodYear: 2026,
      periodMonth: 7,
      version: null,
      locale: "de",
      footerDate: "31.07.2026",
      timeZone: "Europe/Vienna",
    });
    if ("error" in model) throw new Error(model.error);
    expect(model.lines[0].startLabel).toBe("06:30");
    expect(model.lines[0].endLabel).toBe("18:00");
  });

  it("Stempel-Verlauf rechnet ebenfalls in der Zeitzone der Firma", () => {
    const weeks = buildPunchHistory(
      [
        {
          segment_type: "PROJECT",
          project_id: null,
          work_date: "2026-12-14",
          started_at: "2026-12-14T05:30:00.000Z",
          ended_at: "2026-12-14T17:00:00.000Z",
        },
      ],
      () => "",
      Date.parse("2026-12-20T00:00:00Z"),
      "Europe/Berlin",
    );
    expect(weeks[0].days[0].start).toBe("06:30");
    expect(weeks[0].days[0].end).toBe("18:00");
  });
});

describe("Zeitzone aus dem Browser", () => {
  it("nimmt die Zone des Browsers vor der Firmenzone", async () => {
    const { resolveTimeTrackingTimeZone } = await import("@/lib/hr/tenant-timezone.server");
    const rpc = async () => ({ data: "Asia/Almaty" });
    const supabase = { rpc } as never;
    expect(await resolveTimeTrackingTimeZone(supabase, "t1", "Europe/Berlin")).toBe("Europe/Berlin");
    expect(await resolveTimeTrackingTimeZone(supabase, "t1", undefined)).toBe("Asia/Almaty");
    expect(await resolveTimeTrackingTimeZone(supabase, "t1", "Nicht/Echt")).toBe("Asia/Almaty");
  });

  it("Almaty-Firma, Eintrag in Deutschland: mit Browserzone stimmen die Zeiten", () => {
    const model = buildTimesheetPdfModel({
      groups: groupSegmentsByDayCustomerProject([work]),
      scope: "customer",
      customerId: "c1",
      employeeName: "Erika Beispiel",
      customerName: "Kunde A",
      periodYear: 2026,
      periodMonth: 12,
      version: 1,
      locale: "de",
      footerDate: "31.12.2026",
      timeZone: "Europe/Berlin",
    });
    if ("error" in model) throw new Error(model.error);
    expect(`${model.lines[0].startLabel}–${model.lines[0].endLabel}`).toBe("06:30–18:00");
  });
});
