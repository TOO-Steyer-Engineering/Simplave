import { describe, expect, it } from "vitest";

import {
  inferOnboardingResumeStepIndex,
  onboardingPath,
  onboardingStepIndexFromNumber,
  onboardingStepNumberFromIndex,
  parseOnboardingStepNumber,
  resolveOnboardingInitialStepIndex,
} from "../onboarding-steps";

describe("onboarding-steps", () => {
  it("maps step numbers 1–6 to indices", () => {
    expect(onboardingStepIndexFromNumber(1)).toBe(0);
    expect(onboardingStepIndexFromNumber(6)).toBe(5);
    expect(onboardingStepNumberFromIndex(4)).toBe(5);
  });

  it("rejects invalid step numbers", () => {
    expect(parseOnboardingStepNumber("0")).toBeNull();
    expect(parseOnboardingStepNumber("7")).toBeNull();
    expect(parseOnboardingStepNumber("x")).toBeNull();
  });

  it("builds onboarding paths with step query", () => {
    expect(onboardingPath(3)).toBe("/onboarding?step=3");
    expect(onboardingPath(6, { mailConnected: "a@b.de" })).toBe(
      "/onboarding?step=6&mailConnected=a%40b.de",
    );
  });

  it("prefers URL step over resume inference", () => {
    expect(
      resolveOnboardingInitialStepIndex({
        stepParam: "4",
        hasPrimaryLegalEntity: true,
        hasBankAccount: true,
        hasSequencePrefs: false,
        hasMailAccount: false,
      }),
    ).toBe(3);
  });

  it("startet bei Unternehmen wenn noch kein Rechtsträger existiert (auch mit Tenant-Name)", () => {
    expect(
      inferOnboardingResumeStepIndex({
        hasPrimaryLegalEntity: false,
        hasBankAccount: false,
        hasSequencePrefs: false,
        hasMailAccount: false,
      }),
    ).toBe(0);
  });

  it("setzt nach Rechtsträger ohne Bank bei Bank fort", () => {
    expect(
      inferOnboardingResumeStepIndex({
        hasPrimaryLegalEntity: true,
        hasBankAccount: false,
        hasSequencePrefs: false,
        hasMailAccount: false,
      }),
    ).toBe(2);
  });

  it("setzt nach Bank ohne Nummernkreise bei Nummernkreisen fort", () => {
    expect(
      inferOnboardingResumeStepIndex({
        hasPrimaryLegalEntity: true,
        hasBankAccount: true,
        hasSequencePrefs: false,
        hasMailAccount: false,
      }),
    ).toBe(3);
  });

  it("forces mail step for OAuth return", () => {
    expect(
      resolveOnboardingInitialStepIndex({
        forceMailStep: true,
        stepParam: "1",
        hasPrimaryLegalEntity: false,
        hasBankAccount: false,
        hasSequencePrefs: false,
        hasMailAccount: false,
      }),
    ).toBe(5);
  });
});
