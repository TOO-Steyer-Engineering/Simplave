import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  removeParticipant: vi.fn(async () => undefined),
  ServerError: class ServerErrorMock extends Error {
    status: number;
    code?: string;

    constructor(name: string, message: string, status: number, code?: string) {
      super(message);
      this.name = name;
      this.status = status;
      this.code = code;
    }
  },
  RoomServiceClient: vi.fn(function RoomServiceClientMock() {
    return { removeParticipant: mocks.removeParticipant };
  }),
}));

vi.mock("livekit-server-sdk", () => ({
  RoomServiceClient: mocks.RoomServiceClient,
  ServerError: mocks.ServerError,
}));

import { removeLivekitParticipant } from "@/lib/chat/livekit-room-service.server";

describe("removeLivekitParticipant", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.LIVEKIT_API_KEY = "test-key";
    process.env.LIVEKIT_API_SECRET = "test-secret";
    process.env.LIVEKIT_WS_URL = "wss://rtc.simplave.example.com";
    process.env.LIVEKIT_HEALTH_URL = "http://127.0.0.1:7880/";
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.LIVEKIT_API_KEY;
    delete process.env.LIVEKIT_API_SECRET;
    delete process.env.LIVEKIT_WS_URL;
    delete process.env.LIVEKIT_HEALTH_URL;
  });

  it("nutzt den kanonischen HTTPS-Host und entfernt nach Identity", async () => {
    await removeLivekitParticipant("easyerp-call-c1", "user-1");

    expect(mocks.RoomServiceClient).toHaveBeenCalledWith(
      "https://rtc.simplave.example.com/",
      "test-key",
      "test-secret",
    );
    expect(mocks.removeParticipant).toHaveBeenCalledWith(
      "easyerp-call-c1",
      "user-1",
    );
  });

  it("behandelt nur echten LiveKit-not_found idempotent", async () => {
    const error = new mocks.ServerError(
      "NotFound",
      "participant does not exist",
      404,
      "not_found",
    );
    mocks.removeParticipant.mockRejectedValueOnce(error);

    await expect(
      removeLivekitParticipant("easyerp-call-c1", "user-1"),
    ).resolves.toBeUndefined();
  });

  it.each([
    { status: 404, message: "proxy path not found" },
    { status: 404, code: "not_found", message: "forged plain object" },
    new mocks.ServerError("Unavailable", "offline", 503, "unavailable"),
  ])("wirft Proxy-, Fremd- und andere LiveKit-Fehler weiter", async (error) => {
    mocks.removeParticipant.mockRejectedValueOnce(error);

    await expect(
      removeLivekitParticipant("easyerp-call-c1", "user-1"),
    ).rejects.toBe(error);
  });
});
