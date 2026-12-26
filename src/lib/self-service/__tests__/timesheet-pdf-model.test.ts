import { describe, expect, it } from "vitest";
import { groupSegmentsByDayCustomerProject } from "@/lib/self-service/timesheet-grouping";
import { buildTimesheetPdfModel } from "@/lib/self-service/timesheet-pdf-model";
import type { SegmentForTimesheet } from "@/lib/self-service/timesheet-types";

const work: SegmentForTimesheet = {
  id: "w1",
  workDate: "2026-08-10",
  startedAt: "2026-08-10T07:00:00.000Z",
  endedAt: "2026-08-10T17:00:00.000Z",
  segmentType: "PROJECT",
  projectId: "p1",
  projectName: "MMA",
  customerId: "c1",
  customerName: "Kunde A",
  note: "Montage",
  origin: "punch",
  sessionId: "s1",
  workLineId: null,
  workLineTitle: null,
};
const pause: SegmentForTimesheet = {
  ...work,
  id: "b1",
  segmentType: "BREAK",
  projectId: null,
  projectName: null,
  customerId: null,
  customerName: null,
  startedAt: "2026-08-10T11:00:00.000Z",
  endedAt: "2026-08-10T11:45:00.000Z",
  note: null,
};

describe("buildTimesheetPdfModel", () => {
  it("lehnt Alle-Kunden im customer-scope ab", () => {
    const groups = groupSegmentsByDayCustomerProject([work]);
    expect(
      buildTimesheetPdfModel({
        groups,
        scope: "customer",
        customerId: "",
        employeeName: "Erika Musterfrau",
        customerName: "Kunde A",
        periodYear: 2026,
        periodMonth: 8,
        version: null,
        locale: "de",
        footerDate: "2026-09-01",
      }),
    ).toEqual({ error: "NO_CUSTOMER" });
  });

  it("lässt running und Intern weg und summiert KW", () => {
    const running = { ...work, id: "r1", endedAt: null, sessionId: "s2" };
    const intern = {
      ...work,
      id: "i1",
      customerId: null,
      customerName: null,
      segmentType: "INTERNAL" as const,
      projectId: null,
      sessionId: "s3",
    };
    const groups = groupSegmentsByDayCustomerProject([work, pause, running, intern]);
    const model = buildTimesheetPdfModel({
      groups,
      scope: "customer",
      customerId: "c1",
      employeeName: "Erika Musterfrau",
      customerName: "Kunde A",
      periodYear: 2026,
      periodMonth: 8,
      version: 1,
      locale: "de",
      footerDate: "2026-09-01",
    });
    if ("error" in model) throw new Error(model.error);
    expect(model.lines).toHaveLength(1);
    expect(model.grandTotalHours).toBe(10);
    expect(model.employeeBlockLetters).toBe("ERIKA MUSTERFRAU");
    expect(model.customerBlockLetters).toBe("KUNDE A");
    expect(model.weekTotals.length).toBeGreaterThan(0);
  });

  it("month-scope enthält alle Kunden außer Intern", () => {
    const workB: SegmentForTimesheet = {
      ...work,
      id: "w2",
      customerId: "c2",
      customerName: "Kunde B",
      projectId: "p2",
      projectName: "Bau",
      sessionId: "s4",
    };
    const intern = {
      ...work,
      id: "i1",
      customerId: null,
      customerName: null,
      segmentType: "INTERNAL" as const,
      projectId: null,
      sessionId: "s3",
    };
    const groups = groupSegmentsByDayCustomerProject([work, pause, workB, intern]);
    const model = buildTimesheetPdfModel({
      groups,
      scope: "month",
      customerId: "",
      employeeName: "Erika Musterfrau",
      customerName: "Alle Kunden",
      periodYear: 2026,
      periodMonth: 8,
      version: 1,
      locale: "de",
      footerDate: "2026-09-01",
    });
    if ("error" in model) throw new Error(model.error);
    expect(model.lines).toHaveLength(2);
    expect(model.customerName).toBe("Alle Kunden");
  });

  it("schreibt ein PDF", async () => {
    const groups = groupSegmentsByDayCustomerProject([work, pause]);
    const model = buildTimesheetPdfModel({
      groups,
      scope: "customer",
      customerId: "c1",
      employeeName: "Erika Musterfrau",
      customerName: "Kunde A",
      periodYear: 2026,
      periodMonth: 8,
      version: 1,
      locale: "de",
      footerDate: "2026-09-01",
    });
    if ("error" in model) throw new Error(model.error);
    const { renderTimesheetPdf } = await import("@/lib/self-service/timesheet-pdf");
    const bytes = await renderTimesheetPdf(model);
    expect(Buffer.from(bytes).subarray(0, 4).toString()).toBe("%PDF");
  });

  it("schreibt PDF trotz ru/pl-Zeichen im Namen", async () => {
    const groups = groupSegmentsByDayCustomerProject([work, pause]);
    const model = buildTimesheetPdfModel({
      groups,
      scope: "customer",
      customerId: "c1",
      employeeName: "Иван Łukasz",
      customerName: "Łódź Клиент",
      periodYear: 2026,
      periodMonth: 8,
      version: 1,
      locale: "pl",
      footerDate: "2026-09-01",
    });
    if ("error" in model) throw new Error(model.error);
    const { renderTimesheetPdf } = await import("@/lib/self-service/timesheet-pdf");
    const bytes = await renderTimesheetPdf(model, {
      letterhead: {
        displayName: "Firma Żółć",
        addressLines: ["ul. Świętokrzyska 1", "00-001 Warszawa"],
      },
    });
    expect(Buffer.from(bytes).subarray(0, 4).toString()).toBe("%PDF");
  });
});
