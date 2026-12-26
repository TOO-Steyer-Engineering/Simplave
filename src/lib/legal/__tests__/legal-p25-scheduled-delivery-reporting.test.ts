/**
 * P2.5: Scheduled Execution, Delivery Channels & Operational Reporting
 * Spec: p2_5_scheduled_execution_delivery_channels_operational_reporting
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { getTenantsForScheduledExecution } from "../scheduled-run-execution";
import {
  getDeliveryChannelForSourceType,
  LEGAL_DELIVERY_CHANNELS,
} from "../delivery-channels";
import {
  getLegalRunReportingMetrics,
  getTenantLegalReminderRuns,
} from "../resolvers";

let chainData: unknown[] = [];

function createChain() {
  const chain = {
    from: () => chain,
    select: () => chain,
    eq: () => chain,
    order: () => chain,
    limit: () => chain,
    gte: () => chain,
    then: (f: (v: { data: unknown }) => unknown) =>
      Promise.resolve({ data: chainData, error: null }).then((v) => f(v)),
    catch: (f: (e: unknown) => unknown) => Promise.resolve({ data: chainData, error: null }).catch(f),
  };
  return chain;
}

const mockSupabase = {
  schema: () => createChain(),
  insert: vi.fn().mockResolvedValue({ error: null }),
};

describe("P2.5 Scheduled Execution", () => {
  beforeEach(() => {
    chainData = [];
  });

  it("getTenantsForScheduledExecution returns tenant_ids with automation enabled", async () => {
    chainData = [{ tenant_id: "t1" }, { tenant_id: "t2" }];
    const ids = await getTenantsForScheduledExecution(mockSupabase as never);
    expect(ids).toEqual(["t1", "t2"]);
  });

  it("getTenantsForScheduledExecution returns empty when no tenants match", async () => {
    chainData = [];
    const ids = await getTenantsForScheduledExecution(mockSupabase as never);
    expect(ids).toEqual([]);
  });
});

describe("P2.5 Delivery Channels", () => {
  it("getDeliveryChannelForSourceType maps user reminders to in_app_user", () => {
    expect(getDeliveryChannelForSourceType("LEGAL_RUNTIME_REMINDER_FIRST_TERMS")).toBe("in_app_user");
    expect(getDeliveryChannelForSourceType("LEGAL_RUNTIME_REMINDER_FINAL_PRIVACY_NOTICE")).toBe("in_app_user");
  });

  it("getDeliveryChannelForSourceType maps admin run to in_app_admin", () => {
    expect(getDeliveryChannelForSourceType("LEGAL_RUNTIME_REMINDER_RUN_ADMIN")).toBe("in_app_admin");
  });

  it("LEGAL_DELIVERY_CHANNELS contains expected channels", () => {
    expect(LEGAL_DELIVERY_CHANNELS).toContain("in_app_user");
    expect(LEGAL_DELIVERY_CHANNELS).toContain("in_app_admin");
    expect(LEGAL_DELIVERY_CHANNELS).toContain("runtime_center");
  });
});

describe("P2.5 Operational Reporting", () => {
  beforeEach(() => {
    chainData = [];
  });

  it("getLegalRunReportingMetrics returns metrics from runs", async () => {
    chainData = [
      { run_at: "2025-01-02T10:00:00Z", run_status: "failed", reminders_created: 0 },
      { run_at: "2025-01-01T10:00:00Z", run_status: "completed", reminders_created: 5 },
    ];
    const metrics = await getLegalRunReportingMetrics(mockSupabase as never, "t1");
    expect(metrics.totalRuns).toBe(2);
    expect(metrics.successfulRuns).toBe(1);
    expect(metrics.failedRuns).toBe(1);
    expect(metrics.lastSuccessfulRun).toBe("2025-01-01T10:00:00Z");
    expect(metrics.lastFailedRun).toBe("2025-01-02T10:00:00Z");
    expect(metrics.totalRemindersSent).toBe(5);
    expect(metrics.consecutiveFailures).toBe(1);
  });

  it("getTenantLegalReminderRuns includes run_status and run_trigger", async () => {
    chainData = [
      {
        id: "r1",
        run_type: "reminder",
        run_at: "2025-01-01T10:00:00Z",
        reminders_created: 3,
        jurisdiction_code: "DE",
        document_kind: "terms",
        run_status: "completed",
        run_trigger: "scheduled",
        error_message: null,
      },
    ];
    const runs = await getTenantLegalReminderRuns(mockSupabase as never, "t1", 5);
    expect(runs[0].runStatus).toBe("completed");
    expect(runs[0].runTrigger).toBe("scheduled");
  });
});
