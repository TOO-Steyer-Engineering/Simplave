import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/mail/graph-subscription-lookup.server", () => ({
  lookupGraphSubscription: vi.fn(),
}));

vi.mock("@/lib/mail/mail-service-client", () => ({
  mailServiceNotifySync: vi.fn(),
}));

import { lookupGraphSubscription } from "@/lib/mail/graph-subscription-lookup.server";
import { mailServiceNotifySync } from "@/lib/mail/mail-service-client";
import { GET, POST } from "../route";

function request(
  url: string,
  init?: { method?: string; body?: string; headers?: Record<string, string> },
): NextRequest {
  return new NextRequest(url, {
    method: init?.method ?? "GET",
    body: init?.body,
    headers: init?.headers,
  });
}

describe("Graph notifications webhook", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns validation token as text/plain for GET", async () => {
    const res = await GET(request("https://app.test/api/mail/graph/notifications?validationToken=abc"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/plain");
    expect(await res.text()).toBe("abc");
    expect(mailServiceNotifySync).not.toHaveBeenCalled();
  });

  it("returns validation token as text/plain for POST", async () => {
    const res = await POST(
      request("https://app.test/api/mail/graph/notifications?validationToken=xyz", { method: "POST" }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/plain");
    expect(await res.text()).toBe("xyz");
  });

  it("returns 401 when all notifications are invalid", async () => {
    vi.mocked(lookupGraphSubscription).mockResolvedValue(null);
    const res = await POST(
      request("https://app.test/api/mail/graph/notifications", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          value: [{ subscriptionId: "unknown", clientState: "s", resource: "Users/x/Messages/y", changeType: "created" }],
        }),
      }),
    );
    expect(res.status).toBe(401);
    expect(mailServiceNotifySync).not.toHaveBeenCalled();
  });

  it("returns 401 when clientState does not match", async () => {
    vi.mocked(lookupGraphSubscription).mockResolvedValue({
      tenantId: "tenant-1",
      accountId: "account-1",
      clientState: "expected-state",
    });
    const res = await POST(
      request("https://app.test/api/mail/graph/notifications", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          value: [
            {
              subscriptionId: "sub-1",
              clientState: "wrong",
              resource: "Users/x/Messages/y",
              changeType: "created",
            },
          ],
        }),
      }),
    );
    expect(res.status).toBe(401);
    expect(mailServiceNotifySync).not.toHaveBeenCalled();
  });

  it("returns 202 and enqueues notify-sync for valid notifications", async () => {
    vi.mocked(lookupGraphSubscription).mockResolvedValue({
      tenantId: "tenant-1",
      accountId: "account-1",
      clientState: "good-state",
    });
    vi.mocked(mailServiceNotifySync).mockResolvedValue({ ok: true, jobId: "job-1" });

    const res = await POST(
      request("https://app.test/api/mail/graph/notifications", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          value: [
            {
              subscriptionId: "sub-1",
              clientState: "good-state",
              resource: "Users/x/Messages/y",
              changeType: "created",
            },
            {
              subscriptionId: "sub-1",
              clientState: "good-state",
              resource: "Users/x/Events/y",
              changeType: "updated",
            },
          ],
        }),
      }),
    );

    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ ok: true });
    expect(mailServiceNotifySync).toHaveBeenCalledTimes(2);
    expect(mailServiceNotifySync).toHaveBeenCalledWith({
      tenantId: "tenant-1",
      accountId: "account-1",
      reason: "mail",
    });
    expect(mailServiceNotifySync).toHaveBeenCalledWith({
      tenantId: "tenant-1",
      accountId: "account-1",
      reason: "calendar",
    });
  });

  it("returns 202 when mailServiceNotifySync rejects after valid notification", async () => {
    vi.mocked(lookupGraphSubscription).mockResolvedValue({
      tenantId: "tenant-1",
      accountId: "account-1",
      clientState: "good-state",
    });
    vi.mocked(mailServiceNotifySync).mockRejectedValue(new Error("notify failed"));

    const res = await POST(
      request("https://app.test/api/mail/graph/notifications", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          value: [
            {
              subscriptionId: "sub-1",
              clientState: "good-state",
              resource: "Users/x/Messages/y",
              changeType: "created",
            },
          ],
        }),
      }),
    );

    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ ok: true });
    expect(mailServiceNotifySync).toHaveBeenCalledOnce();
  });

  it("skips unknown subscription and still returns 202 when another is valid", async () => {
    vi.mocked(lookupGraphSubscription).mockImplementation(async (id) => {
      if (id === "known") {
        return { tenantId: "tenant-1", accountId: "account-1", clientState: "state" };
      }
      return null;
    });
    vi.mocked(mailServiceNotifySync).mockResolvedValue({ ok: true });

    const res = await POST(
      request("https://app.test/api/mail/graph/notifications", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          value: [
            { subscriptionId: "unknown", clientState: "s", resource: "Users/x/Messages/y", changeType: "created" },
            { subscriptionId: "known", clientState: "state", resource: "Users/x/Messages/z", changeType: "created" },
          ],
        }),
      }),
    );

    expect(res.status).toBe(202);
    expect(mailServiceNotifySync).toHaveBeenCalledOnce();
  });
});
