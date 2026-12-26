import { describe, expect, it } from "vitest";

import {
  decodeJwtPayload,
  emailFromGraphMe,
  emailFromIdToken,
  MICROSOFT_GRAPH_SCOPES,
  OAUTH_ACCOUNT_SYNC_MODE,
} from "./exchange.js";

function fakeJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.sig`;
}

describe("emailFromGraphMe", () => {
  it("prefers mail over UPN", () => {
    expect(
      emailFromGraphMe({ mail: "a@example.com", userPrincipalName: "b@example.com" }),
    ).toBe("a@example.com");
  });

  it("falls back to UPN when mail is empty", () => {
    expect(emailFromGraphMe({ mail: null, userPrincipalName: "user@contoso.com" })).toBe(
      "user@contoso.com",
    );
  });

  it("returns null when Graph error has no identity fields", () => {
    expect(
      emailFromGraphMe({
        error: { code: "Authorization_RequestDenied", message: "Insufficient privileges" },
      }),
    ).toBeNull();
  });
});

describe("emailFromIdToken", () => {
  it("reads email claim", () => {
    expect(emailFromIdToken(fakeJwt({ email: "me@example.com" }))).toBe("me@example.com");
  });

  it("reads preferred_username when email missing", () => {
    expect(emailFromIdToken(fakeJwt({ preferred_username: "me@contoso.com" }))).toBe(
      "me@contoso.com",
    );
  });

  it("ignores non-email strings", () => {
    expect(emailFromIdToken(fakeJwt({ preferred_username: "local-only" }))).toBeNull();
  });
});

describe("decodeJwtPayload", () => {
  it("returns null for garbage", () => {
    expect(decodeJwtPayload("not-a-jwt")).toBeNull();
  });
});

describe("MICROSOFT_GRAPH_SCOPES", () => {
  it("includes calendars for mail calendar sync", () => {
    expect(MICROSOFT_GRAPH_SCOPES).toContain("https://graph.microsoft.com/Calendars.ReadWrite");
    expect(MICROSOFT_GRAPH_SCOPES).toContain("https://graph.microsoft.com/Calendars.Read.Shared");
    expect(MICROSOFT_GRAPH_SCOPES).toContain("https://graph.microsoft.com/Group.Read.All");
    expect(MICROSOFT_GRAPH_SCOPES).toContain("https://graph.microsoft.com/Mail.ReadWrite");
    expect(MICROSOFT_GRAPH_SCOPES).toContain("offline_access");
  });
});

describe("OAUTH_ACCOUNT_SYNC_MODE", () => {
  it("bleibt polling fuer Graph/Gmail OAuth-Accounts", () => {
    expect(OAUTH_ACCOUNT_SYNC_MODE).toBe("polling");
  });
});
