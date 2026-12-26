import { beforeEach, describe, expect, it, vi } from "vitest";

const bearerOk = vi.fn();
const createInApp = vi.fn();
const members = vi.fn();

vi.mock("@/lib/mail/mail-service-token", () => ({ mailServiceBearerOk: (h: string | null) => bearerOk(h) }));
vi.mock("@/lib/notifications/create-in-app-notifications", () => ({
  createInAppNotifications: (...args: unknown[]) => createInApp(...args),
}));
vi.mock("@/lib/database/server", () => ({
  createServiceRoleClient: async () => ({
    from: () => ({ select: () => ({ eq: () => ({ in: (_c: string, ids: string[]) => members(ids) }) }) }),
  }),
}));

import { POST } from "../route";

const T = "11111111-1111-1111-1111-111111111111";
const U1 = "22222222-2222-2222-2222-222222222222";
const U2 = "33333333-3333-3333-3333-333333333333";

function req(body: unknown, auth = "Bearer x") {
  return new Request("http://localhost/api/internal/notifications", {
    method: "POST",
    headers: { authorization: auth, "content-type": "application/json" },
    body: JSON.stringify(body),
  }) as never;
}

describe("POST /api/internal/notifications", () => {
  beforeEach(() => {
    bearerOk.mockReset().mockResolvedValue(true);
    createInApp.mockReset().mockResolvedValue(1);
    members.mockReset().mockResolvedValue({ data: [{ user_id: U1 }] });
  });

  it("ohne Dienst-Token 401", async () => {
    bearerOk.mockResolvedValue(false);
    const res = await POST(req({}));
    expect(res.status).toBe(401);
  });

  it("benachrichtigt nur Mitglieder des Mandanten, Link nur intern", async () => {
    const res = await POST(
      req({ tenantId: T, userIds: [U1, U2], title: "Mail nicht gesendet", body: "Grund", category: "WARNING", link: "https://evil.example", sourceType: "MAIL_SEND_FAILED", sourceId: U1 }),
    );
    expect(res.status).toBe(200);
    expect(createInApp).toHaveBeenCalledTimes(1);
    const input = createInApp.mock.calls[0][1];
    expect(input).toMatchObject({ tenantId: T, userIds: [U1], category: "WARNING", link: null, sourceType: "MAIL_SEND_FAILED" });
  });

  it("lehnt unvollständige Meldungen ab", async () => {
    const res = await POST(req({ tenantId: T, userIds: [U1], title: "", sourceType: "MAIL_SEND_FAILED" }));
    expect(res.status).toBe(400);
  });
});
