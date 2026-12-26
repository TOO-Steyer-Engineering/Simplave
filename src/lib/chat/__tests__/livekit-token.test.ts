import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  addGrant: vi.fn(),
  toJwt: vi.fn(() => "jwt-mock"),
  AccessToken: vi.fn(function AccessTokenMock(
    this: { addGrant: typeof mocks.addGrant; toJwt: typeof mocks.toJwt },
    _apiKey: string,
    _apiSecret: string,
    options?: { identity?: string; ttl?: number },
  ) {
    this.addGrant = mocks.addGrant;
    this.toJwt = mocks.toJwt;
    return this;
  }),
}));

vi.mock("livekit-server-sdk", () => ({
  AccessToken: mocks.AccessToken,
}));

import {
  canMintLivekitTokenForParticipant,
  mintLivekitToken,
} from "@/lib/chat/livekit-token.server";

const call = {
  participants: [
    { userId: "joined-user", state: "joined" },
    { userId: "invited-user", state: "invited" },
    { userId: "declined-user", state: "declined" },
    { userId: "left-user", state: "left" },
    { userId: "missed-user", state: "missed" },
  ],
};

describe("mintLivekitToken", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.LIVEKIT_API_KEY = "test-key";
    process.env.LIVEKIT_API_SECRET = "test-secret";
    process.env.LIVEKIT_WS_URL = "wss://rtc.simplave.example.com";
    process.env.LIVEKIT_HEALTH_URL = "http://127.0.0.1:7880/";
  });

  afterEach(() => {
    delete process.env.LIVEKIT_API_KEY;
    delete process.env.LIVEKIT_API_SECRET;
    delete process.env.LIVEKIT_WS_URL;
    delete process.env.LIVEKIT_HEALTH_URL;
  });

  it("mints JWT with room grant", async () => {
    const token = await mintLivekitToken({
      callId: "c1",
      userId: "u1",
      livekitRoom: "easyerp-call-c1",
    });

    expect(token).toBe("jwt-mock");
    expect(mocks.AccessToken).toHaveBeenCalledWith("test-key", "test-secret", {
      identity: "u1",
      ttl: 2 * 60,
    });
    expect(mocks.addGrant).toHaveBeenCalledWith({
      roomJoin: true,
      room: "easyerp-call-c1",
      canPublish: true,
      canSubscribe: true,
      canPublishData: false,
    });
    expect(mocks.toJwt).toHaveBeenCalled();
  });

  it("throws livekit_unconfigured when env is missing", async () => {
    delete process.env.LIVEKIT_API_KEY;
    delete process.env.LIVEKIT_API_SECRET;
    delete process.env.LIVEKIT_WS_URL;
    delete process.env.LIVEKIT_HEALTH_URL;

    await expect(
      mintLivekitToken({
        callId: "c1",
        userId: "u1",
        livekitRoom: "easyerp-call-c1",
      }),
    ).rejects.toThrow("livekit_unconfigured");
  });
});

describe("canMintLivekitTokenForParticipant", () => {
  it.each(["joined-user", "invited-user"])(
    "erlaubt Token für %s",
    (userId) => {
      expect(canMintLivekitTokenForParticipant(call, userId)).toBe(true);
    },
  );

  it.each([
    "declined-user",
    "left-user",
    "missed-user",
    "foreign-user",
  ])("verweigert Token für %s", (userId) => {
    expect(canMintLivekitTokenForParticipant(call, userId)).toBe(false);
  });
});
