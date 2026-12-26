import "server-only";

import { NextResponse } from "next/server";

import { downloadTimesheetPdfAction } from "@/app/(main)/dashboard/self-service/timetracking/actions";
import type { OutgoingMailFile } from "@/lib/mail/send";
import type { TimesheetScope } from "@/lib/self-service/timesheet-scope";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Stundenzettel als Mailanhang: Mitarbeiter, Umfang (Kunde/Monat) und Zeitraum. */
export type TimesheetMailRef = {
  employeeId: string;
  scope: TimesheetScope;
  customerId: string | null;
  periodYear: number;
  periodMonth: number;
};

function isRef(value: unknown): value is TimesheetMailRef {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.employeeId === "string" &&
    UUID_RE.test(v.employeeId) &&
    (v.scope === "customer" || v.scope === "month") &&
    (v.customerId === null || typeof v.customerId === "string") &&
    Number.isInteger(v.periodYear) &&
    Number.isInteger(v.periodMonth) &&
    (v.periodMonth as number) >= 1 &&
    (v.periodMonth as number) <= 12
  );
}

/**
 * Stundenzettel-PDF für die Mail: auf dem Server gerendert, mit denselben Rechten wie der
 * PDF-Export (eigener Stundenzettel oder HR). Nie roh aus dem Request übernommen.
 */
export async function timesheetMailFiles(raw: unknown): Promise<OutgoingMailFile[] | Response> {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw) || raw.length > 1 || !raw.every(isRef)) {
    return NextResponse.json({ error: "invalid timesheets" }, { status: 400 });
  }
  const files: OutgoingMailFile[] = [];
  for (const ref of raw) {
    const pdf = await downloadTimesheetPdfAction(ref);
    if (!pdf.ok) return NextResponse.json({ error: `timesheet ${pdf.code}` }, { status: 422 });
    files.push({ filename: pdf.filename, contentType: "application/pdf", content: Buffer.from(pdf.base64, "base64") });
  }
  return files;
}
