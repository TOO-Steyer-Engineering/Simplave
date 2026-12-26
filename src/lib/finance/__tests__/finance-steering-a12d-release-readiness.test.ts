import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  assessFinanceSteeringA12dReleaseReadiness,
  FINANCE_STEERING_A12D_OUTBOX_WORKER_LAST_ERRORS,
} from "../finance-steering-a12d-release-readiness";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outboxWorkerSource = readFileSync(
  join(__dirname, "../finance-steering-a11a-external-delivery.ts"),
  "utf8"
);

describe("finance-steering-a12d-release-readiness", () => {
  it("classifies blocked without service role", () => {
    expect(
      assessFinanceSteeringA12dReleaseReadiness({
        serviceRoleAvailable: false,
        diagnosticsLoaded: false,
        mailFromConfigured: true,
        resendConfigValid: true,
        tenantExternalEmailAllowed: true,
      }).level
    ).toBe("blocked");
  });

  it("classifies blocked without diagnostics", () => {
    expect(
      assessFinanceSteeringA12dReleaseReadiness({
        serviceRoleAvailable: true,
        diagnosticsLoaded: false,
        mailFromConfigured: true,
        resendConfigValid: true,
        tenantExternalEmailAllowed: true,
      }).level
    ).toBe("blocked");
  });

  it("classifies conditional when mail stack incomplete", () => {
    expect(
      assessFinanceSteeringA12dReleaseReadiness({
        serviceRoleAvailable: true,
        diagnosticsLoaded: true,
        mailFromConfigured: false,
        resendConfigValid: true,
        tenantExternalEmailAllowed: true,
      }).level
    ).toBe("conditional_ready");
  });

  it("classifies go_live_ready when mail stack ok", () => {
    expect(
      assessFinanceSteeringA12dReleaseReadiness({
        serviceRoleAvailable: true,
        diagnosticsLoaded: true,
        mailFromConfigured: true,
        resendConfigValid: true,
        tenantExternalEmailAllowed: true,
      }).level
    ).toBe("go_live_ready");
  });

  it("documents outbox worker last_error literals present in worker source", () => {
    for (const code of FINANCE_STEERING_A12D_OUTBOX_WORKER_LAST_ERRORS) {
      expect(outboxWorkerSource).toContain(`"${code}"`);
    }
  });
});
