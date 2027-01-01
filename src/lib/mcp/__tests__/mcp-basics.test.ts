import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import { clampLimit, optInt, reqUuid, requireConfirmed } from "../args";
import { isAllowedRedirectUri } from "../redirect-uri";
import { pkceS256, sha256Hex } from "../tokens.server";
import { McpToolError } from "../tool-types";

describe("redirect URIs", () => {
  it("allows https and local http only", () => {
    expect(isAllowedRedirectUri("https://claude.ai/api/mcp/auth_callback")).toBe(true);
    expect(isAllowedRedirectUri("http://localhost:33418/callback")).toBe(true);
    expect(isAllowedRedirectUri("http://127.0.0.1:5000/cb")).toBe(true);
    expect(isAllowedRedirectUri("http://evil.example/cb")).toBe(false);
    expect(isAllowedRedirectUri("javascript:alert(1)")).toBe(false);
    expect(isAllowedRedirectUri("https://claude.ai/cb#frag")).toBe(false);
    expect(isAllowedRedirectUri("not a url")).toBe(false);
  });
});

describe("PKCE and hashing", () => {
  it("matches the RFC 7636 example", () => {
    expect(pkceS256("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  });
  it("stores only SHA-256 hex", () => {
    expect(sha256Hex("abc")).toBe(createHash("sha256").update("abc").digest("hex"));
  });
});

describe("tool arguments", () => {
  it("rejects bad UUIDs and out-of-range numbers", () => {
    expect(() => reqUuid({ id: "x" }, "id")).toThrow(McpToolError);
    expect(reqUuid({ id: "2b5f0c1e-3c4d-4e5f-8a9b-0c1d2e3f4a5b" }, "id")).toBe("2b5f0c1e-3c4d-4e5f-8a9b-0c1d2e3f4a5b");
    expect(() => optInt({ m: 13 }, "m", 1, 12)).toThrow(McpToolError);
    expect(clampLimit({})).toBe(25);
  });
  it("requires explicit confirmation for irreversible steps", () => {
    expect(() => requireConfirmed({}, "Sending a mail")).toThrow(/confirmed: true/);
    expect(() => requireConfirmed({ confirmed: "true" }, "Sending a mail")).toThrow(McpToolError);
    expect(() => requireConfirmed({ confirmed: true }, "Sending a mail")).not.toThrow();
  });
});
