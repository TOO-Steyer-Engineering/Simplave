import { beforeEach, describe, expect, it, vi } from "vitest";

const probeLivekitHealth = vi.fn();
vi.mock("@/lib/chat/livekit-health.server", () => ({
  probeLivekitHealth: (...args: unknown[]) => probeLivekitHealth(...args),
}));

const createClient = vi.fn();
const hasPermission = vi.fn();
vi.mock("@/lib/database/server", () => ({
  createClient: () => createClient(),
}));
vi.mock("@/lib/permissions/requirePermission", () => ({
  hasPermission: (...args: unknown[]) => hasPermission(...args),
  PERMISSION_KEYS: { CHAT_USE: "chat.use" },
}));

describe("GET /api/chat/calls/health", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createClient.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) },
    });
    hasPermission.mockResolvedValue(true);
    probeLivekitHealth.mockResolvedValue({
      configured: true,
      signalingReachable: true,
    });
  });

  it("ohne Session → 401", async () => {
    createClient.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: null } }) },
    });
    const { GET } = await import("../route");
    const res = await GET();
    expect(res.status).toBe(401);
    expect(probeLivekitHealth).not.toHaveBeenCalled();
  });

  it("ohne chat.use → 403", async () => {
    hasPermission.mockResolvedValue(false);
    const { GET } = await import("../route");
    const res = await GET();
    expect(res.status).toBe(403);
    expect(probeLivekitHealth).not.toHaveBeenCalled();
  });

  it("liefert nur Booleans ohne Secrets", async () => {
    probeLivekitHealth.mockResolvedValue({
      configured: true,
      signalingReachable: false,
    });
    const { GET } = await import("../route");
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      configured: true,
      signalingReachable: false,
    });
    expect(Object.keys(body).sort()).toEqual(["configured", "signalingReachable"]);
    expect(JSON.stringify(body)).not.toContain("lk-secret");
    expect(JSON.stringify(body)).not.toContain("127.0.0.1");
  });
});
