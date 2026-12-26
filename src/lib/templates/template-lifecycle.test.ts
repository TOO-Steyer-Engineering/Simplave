import { describe, it, expect } from "vitest";
import {
  canTransition,
  getValidTransitions,
  checkTemplateReadiness,
  isTemplateEditable,
  isTemplateResolvable,
  isTemplateDeprecatedWarning,
  type TemplateReadinessInput,
} from "./template-lifecycle";

function makeInput(overrides: Partial<TemplateReadinessInput> = {}): TemplateReadinessInput {
  return {
    hasVersions: true,
    activeVersionHasLayout: true,
    hasDocumentType: true,
    scope: "tenant_default",
    legalEntityId: null,
    ...overrides,
  };
}

describe("canTransition", () => {
  it("allows draft → review_ready", () => expect(canTransition("draft", "review_ready")).toBe(true));
  it("allows review_ready → active", () => expect(canTransition("review_ready", "active")).toBe(true));
  it("allows active → deprecated", () => expect(canTransition("active", "deprecated")).toBe(true));
  it("allows active → archived", () => expect(canTransition("active", "archived")).toBe(true));
  it("blocks draft → active", () => expect(canTransition("draft", "active")).toBe(false));
  it("blocks archived → anything", () => expect(canTransition("archived", "draft")).toBe(false));
});

describe("getValidTransitions", () => {
  it("returns transitions for draft", () => expect(getValidTransitions("draft")).toEqual(["review_ready"]));
  it("returns empty for archived", () => expect(getValidTransitions("archived")).toEqual([]));
});

describe("checkTemplateReadiness", () => {
  it("reports ready when all conditions met", () => {
    const r = checkTemplateReadiness(makeInput());
    expect(r.isReady).toBe(true);
    expect(r.issues).toHaveLength(0);
  });
  it("reports issue when no versions", () => {
    const r = checkTemplateReadiness(makeInput({ hasVersions: false }));
    expect(r.isReady).toBe(false);
    expect(r.issues.some((i) => i.key === "no_versions")).toBe(true);
  });
  it("reports issue when no layout", () => {
    const r = checkTemplateReadiness(makeInput({ activeVersionHasLayout: false }));
    expect(r.issues.some((i) => i.key === "no_layout")).toBe(true);
  });
  it("reports issue for legal_entity_specific without entity", () => {
    const r = checkTemplateReadiness(makeInput({ scope: "legal_entity_specific", legalEntityId: null }));
    expect(r.issues.some((i) => i.key === "no_legal_entity")).toBe(true);
  });
});

describe("isTemplateEditable", () => {
  it("true for draft", () => expect(isTemplateEditable("draft")).toBe(true));
  it("true for review_ready", () => expect(isTemplateEditable("review_ready")).toBe(true));
  it("false for active", () => expect(isTemplateEditable("active")).toBe(false));
});

describe("isTemplateResolvable", () => {
  it("true for active", () => expect(isTemplateResolvable("active")).toBe(true));
  it("true for deprecated", () => expect(isTemplateResolvable("deprecated")).toBe(true));
  it("false for draft", () => expect(isTemplateResolvable("draft")).toBe(false));
});

describe("isTemplateDeprecatedWarning", () => {
  it("true for deprecated", () => expect(isTemplateDeprecatedWarning("deprecated")).toBe(true));
  it("false for active", () => expect(isTemplateDeprecatedWarning("active")).toBe(false));
});
