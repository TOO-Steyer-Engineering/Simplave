import { describe, expect, it } from "vitest";
import {
  evaluateMobileGate,
  evaluateOverflow,
  evaluateNotes,
  evaluatePipeline,
  evaluatePrimaryActions,
  evaluateTwoFactorBanner,
  isPipelineStageFullWidth,
  PIPELINE_FULL_WIDTH_SLACK_PX,
} from "./mobile-gate-evaluator.mjs";

const GATE_ROUTE_RESULTS_PASS = [
  { url: "/dashboard", overflowPx: 0, status: "ok" },
  { url: "/dashboard/tasks", overflowPx: 12, status: "ok" },
  { url: "/dashboard/crm/leads", overflowPx: 0, status: "ok" },
  { url: "/dashboard/finance/finance-core-invoices", overflowPx: 8, status: "ok" },
  { url: "/dashboard/crm/pipeline", overflowPx: 0, status: "ok" },
  { url: "/dashboard/notes", overflowPx: 0, status: "ok" },
  { url: "/dashboard/files", overflowPx: 0, status: "ok" },
  { url: "/dashboard/hr/hr-core-employees", overflowPx: 4, status: "ok" },
  { url: "/dashboard/projects/list", overflowPx: 0, status: "ok" },
  { url: "/company/banking", overflowPx: 0, status: "ok" },
  { url: "/dashboard/documents", overflowPx: 0, status: "ok" },
];

const GATE_PROBES_PASS = {
  twoFactorBanner: {
    present: true,
    position: "relative",
    notFixedOnMobile: true,
    coversH1: false,
    coversTableHead: false,
    bannerTopBelowHeader: true,
  },
  notes: {
    folderListVisible: true,
    desktopCopyAbsent: true,
  },
  pipeline: {
    visibleStageCount: 1,
    stageWidthPx: 334,
    viewportWidthPx: 390,
  },
  primaryActions: {
    sidebarTrigger: { width: 44, height: 44 },
    newButtons: [{ label: "Neu", width: 48, height: 44 }],
  },
};

describe("mobile-gate-evaluator", () => {
  it("passes when all gate routes and probes meet criteria", () => {
    const gate = evaluateMobileGate({
      routeResults: GATE_ROUTE_RESULTS_PASS,
      probes: GATE_PROBES_PASS,
      ranAt: "2026-08-26T00:00:00.000Z",
    });

    expect(gate.status).toBe("pass");
    expect(gate.results.overflow.pass).toBe(true);
    expect(gate.results.twoFactorBanner.pass).toBe(true);
    expect(gate.results.notes.pass).toBe(true);
    expect(gate.results.pipeline.pass).toBe(true);
    expect(gate.results.primaryActions.pass).toBe(true);
  });

  it("fails overflow when a gate route exceeds 24px", () => {
    const overflow = evaluateOverflow([
      ...GATE_ROUTE_RESULTS_PASS.filter((row) => row.url !== "/dashboard/tasks"),
      { url: "/dashboard/tasks", overflowPx: 565, status: "ok" },
    ]);

    expect(overflow.pass).toBe(false);
    expect(overflow.routes.find((row) => row.path === "/dashboard/tasks")?.pass).toBe(false);
  });

  it("fails 2FA banner when position is fixed on mobile", () => {
    const banner = evaluateTwoFactorBanner({
      present: true,
      position: "fixed",
      notFixedOnMobile: false,
      coversH1: false,
      coversTableHead: false,
      bannerTopBelowHeader: true,
    });

    expect(banner.pass).toBe(false);
  });

  it("fails notes when desktop empty-folder copy is visible", () => {
    const notes = evaluateNotes({
      folderListVisible: true,
      desktopCopyAbsent: false,
    });

    expect(notes.pass).toBe(false);
  });

  it("fails pipeline when more than one stage column is visible", () => {
    const pipeline = evaluatePipeline({
      visibleStageCount: 3,
      oneStageFullWidth: false,
    });

    expect(pipeline.pass).toBe(false);
  });

  it("passes pipeline when one stage fills content width within slack", () => {
    expect(isPipelineStageFullWidth(334, 390)).toBe(true);
    expect(PIPELINE_FULL_WIDTH_SLACK_PX).toBe(80);

    const pipeline = evaluatePipeline({
      visibleStageCount: 1,
      stageWidthPx: 334,
      viewportWidthPx: 390,
    });

    expect(pipeline.pass).toBe(true);
    expect(pipeline.oneStageFullWidth).toBe(true);
  });

  it("fails pipeline when stage is too narrow for viewport slack", () => {
    expect(isPipelineStageFullWidth(300, 390)).toBe(false);

    const pipeline = evaluatePipeline({
      visibleStageCount: 1,
      stageWidthPx: 300,
      viewportWidthPx: 390,
    });

    expect(pipeline.pass).toBe(false);
    expect(pipeline.oneStageFullWidth).toBe(false);
  });

  it("would false-fail pipeline at vw-48 but passes at vw-80 slack", () => {
    const stageWidthPx = 334;
    const viewportWidthPx = 390;

    expect(stageWidthPx >= viewportWidthPx - 48).toBe(false);
    expect(isPipelineStageFullWidth(stageWidthPx, viewportWidthPx)).toBe(true);
  });

  it("fails primary actions below 44px touch target", () => {
    const actions = evaluatePrimaryActions({
      sidebarTrigger: { width: 36, height: 36 },
      newButtons: [{ label: "Neu", width: 48, height: 44 }],
    });

    expect(actions.pass).toBe(false);
    expect(actions.sidebarTrigger.pass).toBe(false);
  });

  it("aggregates fail when any dimension fails", () => {
    const gate = evaluateMobileGate({
      routeResults: GATE_ROUTE_RESULTS_PASS,
      probes: {
        ...GATE_PROBES_PASS,
        primaryActions: {
          sidebarTrigger: { width: 36, height: 36 },
          newButtons: [{ label: "Neu", width: 48, height: 44 }],
        },
      },
      ranAt: "2026-08-26T00:00:00.000Z",
    });

    expect(gate.status).toBe("fail");
  });
});
