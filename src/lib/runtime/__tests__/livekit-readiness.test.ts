import { afterEach, describe, expect, it, vi } from "vitest";

import { isLivekitReadyHttpStatus, waitForLivekitReady } from "../docker.server";

describe("isLivekitReadyHttpStatus", () => {
  it("akzeptiert 2xx, 401 und 404", () => {
    expect(isLivekitReadyHttpStatus(200)).toBe(true);
    expect(isLivekitReadyHttpStatus(204)).toBe(true);
    expect(isLivekitReadyHttpStatus(401)).toBe(true);
    expect(isLivekitReadyHttpStatus(404)).toBe(true);
  });

  it("lehnt 5xx und 000 ab", () => {
    expect(isLivekitReadyHttpStatus(500)).toBe(false);
    expect(isLivekitReadyHttpStatus(503)).toBe(false);
    expect(isLivekitReadyHttpStatus(0)).toBe(false);
  });
});

describe("waitForLivekitReady", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("wartet bei 5xx weiter und akzeptiert danach 200", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 500 })
      .mockResolvedValueOnce({ ok: true, status: 200 });
    vi.stubGlobal("fetch", fetchMock);

    await waitForLivekitReady(7880);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]?.[0]).toBe("http://127.0.0.1:7880/");
  });
});
