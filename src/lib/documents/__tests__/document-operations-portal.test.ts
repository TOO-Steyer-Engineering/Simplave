import { describe, it, expect } from "vitest";
import {
  canAccessPortalTouchpoint,
  resolveVisiblePortalStatuses,
  resolveAllowedPortalActions,
  computePortalTouchpointBadge,
  isPortalTouchpointExpired,
} from "../document-operations-portal-engine";
import { mapTouchpointToCardViewModel, mapThreadToSummaryViewModel } from "../document-operations-portal-view-model";
import type { PortalTouchpoint, PortalThread } from "../document-operations-portal-types";

function makeTouchpoint(partial: Partial<PortalTouchpoint> = {}): PortalTouchpoint {
  return {
    id: "tp1",
    tenantId: "t1",
    documentId: "doc-1",
    operationId: null,
    portalCode: "portal-abc123",
    portalType: "customer",
    status: "active",
    visibleStatuses: ["draft", "sent"],
    allowedActions: ["post_message", "upload_evidence"],
    expiresAt: new Date(Date.now() + 86400000).toISOString(),
    createdBy: null,
    createdAt: "2026-01-01T00:00:00Z",
    ...partial,
  };
}

describe("document-operations-portal-engine", () => {
  describe("canAccessPortalTouchpoint", () => {
    it("returns false for null", () => expect(canAccessPortalTouchpoint(null)).toBe(false));
    it("returns false for draft", () => expect(canAccessPortalTouchpoint(makeTouchpoint({ status: "draft" }))).toBe(false));
    it("returns false for revoked", () => expect(canAccessPortalTouchpoint(makeTouchpoint({ status: "revoked" }))).toBe(false));
    it("returns false when expired", () => {
      const tp = makeTouchpoint({ expiresAt: new Date(Date.now() - 1000).toISOString() });
      expect(canAccessPortalTouchpoint(tp)).toBe(false);
    });
    it("returns true for active non-expired", () => expect(canAccessPortalTouchpoint(makeTouchpoint())).toBe(true));
  });

  describe("resolveVisiblePortalStatuses", () => {
    it("returns visible statuses array", () => {
      const tp = makeTouchpoint({ visibleStatuses: ["draft", "sent"] });
      expect(resolveVisiblePortalStatuses(tp)).toEqual(["draft", "sent"]);
    });
  });

  describe("resolveAllowedPortalActions", () => {
    it("returns allowed actions array", () => {
      const tp = makeTouchpoint({ allowedActions: ["post_message"] });
      expect(resolveAllowedPortalActions(tp)).toEqual(["post_message"]);
    });
  });

  describe("computePortalTouchpointBadge", () => {
    it("returns active for active status", () => expect(computePortalTouchpointBadge(makeTouchpoint())).toBe("active"));
    it("returns revoked for revoked status", () => expect(computePortalTouchpointBadge(makeTouchpoint({ status: "revoked" }))).toBe("revoked"));
    it("returns expired when past expiresAt", () => {
      const tp = makeTouchpoint({ expiresAt: new Date(Date.now() - 1000).toISOString() });
      expect(computePortalTouchpointBadge(tp)).toBe("expired");
    });
  });

  describe("isPortalTouchpointExpired", () => {
    it("returns true when past expiresAt", () => {
      const tp = makeTouchpoint({ expiresAt: new Date(Date.now() - 1000).toISOString() });
      expect(isPortalTouchpointExpired(tp)).toBe(true);
    });
    it("returns false when future expiresAt", () => expect(isPortalTouchpointExpired(makeTouchpoint())).toBe(false));
    it("returns false when no expiresAt", () => expect(isPortalTouchpointExpired(makeTouchpoint({ expiresAt: null }))).toBe(false));
  });
});

describe("document-operations-portal-view-model", () => {
  it("maps touchpoint to card view model", () => {
    const tp = makeTouchpoint();
    const out = mapTouchpointToCardViewModel(tp);
    expect(out.id).toBe("tp1");
    expect(out.portalCode).toBe("portal-abc123");
    expect(out.badge).toBe("active");
    expect(out.visibleStatusCount).toBe(2);
  });

  it("maps thread to summary view model", () => {
    const thread: PortalThread = {
      id: "th1",
      tenantId: "t1",
      touchpointId: "tp1",
      threadType: "request",
      subject: "Evidence needed",
      threadStatus: "open",
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    };
    const out = mapThreadToSummaryViewModel(thread);
    expect(out.id).toBe("th1");
    expect(out.subject).toBe("Evidence needed");
    expect(out.threadStatus).toBe("open");
  });
});
