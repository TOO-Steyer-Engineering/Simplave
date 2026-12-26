import { describe, expect, it } from "vitest";

import { normalizeDatabaseApiUrl } from "@/lib/database/config";

describe("normalizeDatabaseApiUrl", () => {
  it("maps easyerp.localhost to loopback with internal port", () => {
    const prevPort = process.env.PORT;
    process.env.PORT = "3500";
    try {
      expect(normalizeDatabaseApiUrl("http://easyerp.localhost:8035/api/database")).toBe(
        "http://127.0.0.1:3500/api/database",
      );
    } finally {
      if (prevPort === undefined) delete process.env.PORT;
      else process.env.PORT = prevPort;
    }
  });

  it("maps localhost to 127.0.0.1 without changing port", () => {
    expect(normalizeDatabaseApiUrl("http://localhost:3000/api/database")).toBe(
      "http://127.0.0.1:3000/api/database",
    );
  });
});
