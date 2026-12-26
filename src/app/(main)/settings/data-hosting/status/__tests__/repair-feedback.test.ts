import { describe, expect, it } from "vitest";
import {
  resolveStartedRepairFeedback,
  shouldShowRepairFeedbackBanner,
} from "../repair-feedback";

const started = {
  status: "started" as const,
  message:
    "Schema-Installation gestartet. Bitte warten, bis alle Schritte abgeschlossen sind.",
};

describe("shouldShowRepairFeedbackBanner", () => {
  it("hides the started banner once the schema is already current", () => {
    expect(
      shouldShowRepairFeedbackBanner({
        feedback: started,
        schemaReady: true,
      }),
    ).toBe(false);
  });

  it("keeps the started banner while installation is still running", () => {
    expect(
      shouldShowRepairFeedbackBanner({
        feedback: started,
        schemaReady: false,
      }),
    ).toBe(true);
  });

  it("keeps error banners even when the schema later becomes ready", () => {
    expect(
      shouldShowRepairFeedbackBanner({
        feedback: { status: "error", message: "Migration fehlgeschlagen." },
        schemaReady: true,
      }),
    ).toBe(true);
  });

  it("hides nothing when there is no feedback", () => {
    expect(
      shouldShowRepairFeedbackBanner({
        feedback: null,
        schemaReady: false,
      }),
    ).toBe(false);
  });
});

describe("resolveStartedRepairFeedback", () => {
  it("clears started feedback after a successful schema poll", () => {
    expect(
      resolveStartedRepairFeedback(started, { schemaReady: true }),
    ).toBeNull();
  });

  it("keeps started feedback while the schema is not ready", () => {
    expect(resolveStartedRepairFeedback(started, { schemaReady: false })).toEqual(
      started,
    );
  });

  it("turns a failed install into an error banner", () => {
    expect(
      resolveStartedRepairFeedback(started, {
        schemaReady: false,
        installError: "Migration 12 fehlgeschlagen.",
      }),
    ).toEqual({
      status: "error",
      message: "Migration 12 fehlgeschlagen.",
    });
  });

  it("leaves success and error action results unchanged", () => {
    const success = { status: "success" as const, message: "Schema ist bereits aktuell." };
    expect(resolveStartedRepairFeedback(success, { schemaReady: true })).toEqual(success);
  });
});
