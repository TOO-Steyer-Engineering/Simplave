import { describe, expect, it } from "vitest";
import type { EmployeePaymentRunWithItems } from "@/lib/finance/employee-payment-run-read-model";
import {
  buildEmployeePaymentRunExportPreviewPayload,
  validateCanonicalTransitionReadiness,
} from "@/lib/finance/employee-payment-run-fepr5-readiness";

function baseRun(overrides: Partial<EmployeePaymentRunWithItems>): EmployeePaymentRunWithItems {
  return {
    id: "run-1",
    tenant_id: "t1",
    legal_entity_id: "le-1",
    legal_entity_name: "LE",
    run_number: "EPR-1",
    status: "prepared",
    covered_period_start: "2026-01-01",
    covered_period_end: "2026-01-31",
    payment_date: "2026-02-15",
    currency_code: "EUR",
    notes: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    items: [],
    ...overrides,
  };
}

function includedItem(amount_minor: bigint): EmployeePaymentRunWithItems["items"][number] {
  return {
    id: "item-1",
    tenant_id: "t1",
    run_id: "run-1",
    employee_id: "emp-1",
    employee_label: "A B",
    amount_minor,
    currency_code: "EUR",
    line_status: "included",
    hr_source_reference: null,
    project_id: null,
    project_label: null,
    created_at: "2026-01-01T00:00:00Z",
  };
}

describe("employee-payment-run-fepr5-readiness", () => {
  it("blocks prepared→posted_exported without payment_date", () => {
    const run = baseRun({ payment_date: null, items: [includedItem(BigInt(100))] });
    expect(validateCanonicalTransitionReadiness(run, "posted_exported")).toEqual({
      ok: false,
      reason: "posted_requires_payment_date",
    });
  });

  it("blocks prepared→posted_exported without included line", () => {
    const run = baseRun({
      items: [
        {
          ...includedItem(BigInt(100)),
          id: "v1",
          line_status: "voided",
        },
      ],
    });
    expect(validateCanonicalTransitionReadiness(run, "posted_exported")).toEqual({
      ok: false,
      reason: "posted_requires_included_line",
    });
  });

  it("blocks prepared→posted_exported when included total is not positive", () => {
    const run = baseRun({ items: [includedItem(BigInt(0))] });
    expect(validateCanonicalTransitionReadiness(run, "posted_exported")).toEqual({
      ok: false,
      reason: "posted_requires_positive_included_total",
    });
  });

  it("allows prepared→posted_exported when payment_date, included line, positive total", () => {
    const run = baseRun({ items: [includedItem(BigInt(1))] });
    expect(validateCanonicalTransitionReadiness(run, "posted_exported")).toEqual({ ok: true });
  });

  it("blocks posted_exported→completed without included line", () => {
    const run = baseRun({
      status: "posted_exported",
      items: [{ ...includedItem(BigInt(100)), line_status: "voided" }],
    });
    expect(validateCanonicalTransitionReadiness(run, "completed")).toEqual({
      ok: false,
      reason: "completed_requires_included_line",
    });
  });

  it("blocks posted_exported→completed when included total not positive", () => {
    const run = baseRun({
      status: "posted_exported",
      items: [includedItem(BigInt(0))],
    });
    expect(validateCanonicalTransitionReadiness(run, "completed")).toEqual({
      ok: false,
      reason: "completed_requires_positive_included_total",
    });
  });

  it("allows posted_exported→completed with valid included total", () => {
    const run = baseRun({
      status: "posted_exported",
      items: [includedItem(BigInt(50))],
    });
    expect(validateCanonicalTransitionReadiness(run, "completed")).toEqual({ ok: true });
  });

  it("does not apply FEPR5 guards to unrelated transitions", () => {
    const run = baseRun({ status: "draft", payment_date: null, items: [] });
    expect(validateCanonicalTransitionReadiness(run, "prepared")).toEqual({ ok: true });
  });

  it("buildEmployeePaymentRunExportPreviewPayload matches schema", () => {
    const run = baseRun({ items: [includedItem(BigInt(99))] });
    const p = buildEmployeePaymentRunExportPreviewPayload(run);
    expect(p.meta.schema).toBe("fepr5_employee_payment_run_export_preview_v1");
    expect(p.run.id).toBe("run-1");
    expect(p.items[0]?.amount_minor).toBe("99");
    expect(p.items[0]?.project_id).toBeNull();
  });

  it("export preview carries explicit project_id on included lines (PLCA1 P3)", () => {
    const pid = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    const run = baseRun({
      items: [{ ...includedItem(BigInt(99)), project_id: pid, project_label: "B — Beta" }],
    });
    const p = buildEmployeePaymentRunExportPreviewPayload(run);
    expect(p.items[0]?.project_id).toBe(pid);
  });

  it("export preview preserves project_id on voided lines — no silent drop (PLCA1 P3)", () => {
    const pid = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const run = baseRun({
      items: [
        {
          ...includedItem(BigInt(100)),
          id: "void-1",
          line_status: "voided",
          project_id: pid,
          project_label: "A",
        },
      ],
    });
    const p = buildEmployeePaymentRunExportPreviewPayload(run);
    expect(p.items[0]?.line_status).toBe("voided");
    expect(p.items[0]?.project_id).toBe(pid);
  });
});
