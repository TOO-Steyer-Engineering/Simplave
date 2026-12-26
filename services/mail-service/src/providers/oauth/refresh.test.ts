import { describe, expect, it, vi } from "vitest";

import { encryptMailSecret, generateMailCredentialsKey } from "../../shared/crypto.js";
import {
  accountNeedsOAuthRefresh,
  buildRefreshTokenUrl,
  isOAuthAccessTokenExpired,
  oauthProviderFamily,
  requestOAuthRefresh,
  resolveOAuthAppCredentials,
  scopesFromJson,
  type OAuthRefreshAccount,
} from "./refresh.js";

describe("isOAuthAccessTokenExpired", () => {
  const now = Date.parse("2026-08-06T12:00:00.000Z");

  it("treats missing expiry as expired", () => {
    expect(isOAuthAccessTokenExpired(null, now)).toBe(true);
    expect(isOAuthAccessTokenExpired(undefined, now)).toBe(true);
  });

  it("applies skew before expiry", () => {
    expect(isOAuthAccessTokenExpired("2026-08-06T12:04:00.000Z", now)).toBe(true);
    expect(isOAuthAccessTokenExpired("2026-08-06T12:10:00.000Z", now)).toBe(false);
  });
});

describe("oauthProviderFamily", () => {
  it("maps graph/gmail", () => {
    expect(oauthProviderFamily("microsoft365_graph")).toBe("microsoft");
    expect(oauthProviderFamily("google_gmail")).toBe("google");
    expect(oauthProviderFamily("ews")).toBeNull();
  });
});

describe("accountNeedsOAuthRefresh", () => {
  it("erneuert Graph auch bei ntlm", () => {
    expect(accountNeedsOAuthRefresh({ authMethod: "ntlm", provider: "microsoft365_graph" })).toBe(true);
    expect(accountNeedsOAuthRefresh({ authMethod: "oauth", provider: "ews" })).toBe(true);
    expect(accountNeedsOAuthRefresh({ authMethod: "ntlm", provider: "ews" })).toBe(false);
  });
});

describe("buildRefreshTokenUrl", () => {
  it("uses microsoft tenant path", () => {
    expect(buildRefreshTokenUrl("microsoft", "contoso")).toBe(
      "https://login.microsoftonline.com/contoso/oauth2/v2.0/token",
    );
    expect(buildRefreshTokenUrl("microsoft", null)).toContain("/common/");
  });

  it("uses google token endpoint", () => {
    expect(buildRefreshTokenUrl("google")).toBe("https://oauth2.googleapis.com/token");
  });
});

describe("resolveOAuthAppCredentials", () => {
  const key = generateMailCredentialsKey();

  it("prefers account-stored client secret", () => {
    const account: OAuthRefreshAccount = {
      id: "a1",
      provider: "microsoft365_graph",
      oauth_token_encrypted: null,
      oauth_refresh_encrypted: null,
      oauth_expires_at: null,
      oauth_client_id: "cid",
      oauth_client_secret_encrypted: encryptMailSecret("csecret", key),
      oauth_tenant: "org",
      oauth_scopes: [],
    };
    expect(resolveOAuthAppCredentials(account, key, { microsoft: { clientId: "env", clientSecret: "env" } })).toEqual(
      { clientId: "cid", clientSecret: "csecret", tenant: "org" },
    );
  });

  it("falls back to env credentials", () => {
    const account: OAuthRefreshAccount = {
      id: "a1",
      provider: "microsoft365_graph",
      oauth_token_encrypted: null,
      oauth_refresh_encrypted: null,
      oauth_expires_at: null,
      oauth_client_id: null,
      oauth_client_secret_encrypted: null,
      oauth_tenant: null,
      oauth_scopes: [],
    };
    expect(
      resolveOAuthAppCredentials(account, key, {
        microsoft: { clientId: "env-id", clientSecret: "env-secret", tenant: "common" },
      }),
    ).toEqual({ clientId: "env-id", clientSecret: "env-secret", tenant: "common" });
  });
});

describe("requestOAuthRefresh", () => {
  it("posts refresh_token grant", async () => {
    const fetchImpl = vi.fn(async () =>
      Response.json({ access_token: "new", expires_in: 3600, refresh_token: "r2" }),
    );
    const tokens = await requestOAuthRefresh({
      family: "microsoft",
      refreshToken: "r1",
      clientId: "cid",
      clientSecret: "sec",
      tenant: "common",
      scopes: ["https://graph.microsoft.com/Mail.ReadWrite"],
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(tokens.access_token).toBe("new");
    expect(fetchImpl).toHaveBeenCalledOnce();
    const [, init] = fetchImpl.mock.calls[0]!;
    const body = String((init as RequestInit).body);
    expect(body).toContain("grant_type=refresh_token");
    expect(body).toContain("refresh_token=r1");
  });
});

describe("scopesFromJson", () => {
  it("filters non-strings", () => {
    expect(scopesFromJson(["a", 1, null, "b"])).toEqual(["a", "b"]);
    expect(scopesFromJson(null)).toEqual([]);
  });
});
