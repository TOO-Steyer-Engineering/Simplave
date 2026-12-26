import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";

import {
  beginDesignbookAuthorization,
  exchangeDesignbookCode,
  loadDesignbookOidcConfig,
  readDesignbookAccessToken,
  type DesignbookOidcConfig,
} from "@/lib/designbook/oidc";

function config(): DesignbookOidcConfig {
  const { privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
  const loaded = loadDesignbookOidcConfig({
    DESIGNBOOK_OIDC_CLIENT_ID: "easyerp",
    DESIGNBOOK_OIDC_CLIENT_SECRET: "secret-value",
    DESIGNBOOK_OIDC_KEY_ID: "kid-1",
    DESIGNBOOK_OIDC_PRIVATE_KEY_PEM: privateKey,
    DESIGNBOOK_PUBLIC_URL: "https://designbook.example.test",
    EASYERP_PUBLIC_APP_URL: "https://example.test",
  });
  if (!loaded) throw new Error("config");
  return loaded;
}

const identity = { sub: "user-1", email: "ada@example.test", name: "Ada" };

describe("Designbook-OIDC", () => {
  it("gibt den Code nur an die feste Penpot-Rückkehradresse", () => {
    const cfg = config();
    const started = beginDesignbookAuthorization(
      {
        clientId: "easyerp",
        redirectUri: cfg.redirectUri,
        responseType: "code",
        state: "penpot-state",
      },
      identity,
      cfg,
    );
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    const location = new URL(started.location);
    expect(location.origin + location.pathname).toBe(cfg.redirectUri);
    expect(location.searchParams.get("state")).toBe("penpot-state");

    const rejected = beginDesignbookAuthorization(
      {
        clientId: "easyerp",
        redirectUri: "https://evil.test/callback",
        responseType: "code",
        state: "x",
      },
      identity,
      cfg,
    );
    expect(rejected).toEqual({ ok: false, status: 400, error: "invalid_redirect_uri" });
  });

  it("löst den Code einmal ein und weist ein falsches Geheimnis ab", () => {
    const cfg = config();
    const started = beginDesignbookAuthorization(
      {
        clientId: cfg.clientId,
        redirectUri: cfg.redirectUri,
        responseType: "code",
        state: null,
      },
      identity,
      cfg,
    );
    if (!started.ok) throw new Error("start");
    const code = new URL(started.location).searchParams.get("code");
    const bad = exchangeDesignbookCode(
      {
        grantType: "authorization_code",
        code,
        redirectUri: cfg.redirectUri,
        clientId: cfg.clientId,
        clientSecret: "wrong",
      },
      cfg,
    );
    expect(bad.ok).toBe(false);

    const again = beginDesignbookAuthorization(
      {
        clientId: cfg.clientId,
        redirectUri: cfg.redirectUri,
        responseType: "code",
        state: null,
      },
      identity,
      cfg,
    );
    if (!again.ok) throw new Error("again");
    const fresh = new URL(again.location).searchParams.get("code");
    const good = exchangeDesignbookCode(
      {
        grantType: "authorization_code",
        code: fresh,
        redirectUri: cfg.redirectUri,
        clientId: cfg.clientId,
        clientSecret: cfg.clientSecret,
      },
      cfg,
    );
    expect(good.ok).toBe(true);
    if (!good.ok) return;
    const claims = readDesignbookAccessToken(good.body.access_token, cfg);
    expect(claims).toEqual(identity);
    const reused = exchangeDesignbookCode(
      {
        grantType: "authorization_code",
        code: fresh,
        redirectUri: cfg.redirectUri,
        clientId: cfg.clientId,
        clientSecret: cfg.clientSecret,
      },
      cfg,
    );
    expect(reused).toMatchObject({ ok: false, error: "invalid_grant" });
  });
});
