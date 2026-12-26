import { afterEach, describe, expect, it, vi } from "vitest";

import { notifySendFailed, sendFailedCopy } from "./send-failed-notify.js";

describe("Hinweis bei gescheitertem Versand", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("nennt Betreff, Empfänger und Grund", () => {
    const copy = sendFailedCopy({ subject: "Angebot AN-1", to: ["kunde@example.com"], error: "Graph send rejected: 400" });
    expect(copy.title).toBe("Mail nicht gesendet");
    expect(copy.body).toContain("„Angebot AN-1“ an kunde@example.com");
    expect(copy.body).toContain("Graph send rejected: 400");
  });

  it("meldet an die App mit Dienst-Token und Link auf die Mail", async () => {
    vi.stubEnv("EASYERP_PUBLIC_APP_URL", "https://app.example.com/");
    const calls: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response("{}", { status: 200 });
    });
    const ok = await notifySendFailed({ serviceToken: "geheim" } as never, {
      tenantId: "t",
      userIds: ["u"],
      messageId: "m-1",
      subject: "Angebot",
      to: ["kunde@example.com"],
      error: "400",
    });
    expect(ok).toBe(true);
    expect(calls[0].url).toBe("https://app.example.com/api/internal/notifications");
    expect(new Headers(calls[0].init.headers).get("authorization")).toBe("Bearer geheim");
    const body = JSON.parse(String(calls[0].init.body));
    expect(body).toMatchObject({ sourceType: "MAIL_SEND_FAILED", sourceId: "m-1", category: "WARNING", userIds: ["u"] });
    expect(body.link).toBe("/dashboard/mail?folder=__unsent__&message=m-1");
  });

  it("ohne Empfänger oder App-URL keine Meldung", async () => {
    vi.stubEnv("EASYERP_PUBLIC_APP_URL", "");
    vi.stubEnv("EASYERP_APP_URL", "");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    const notice = { tenantId: "t", userIds: ["u"], messageId: "m", subject: null, to: [], error: "x" };
    expect(await notifySendFailed({ serviceToken: "x" } as never, notice)).toBe(false);
    expect(await notifySendFailed({ serviceToken: "x" } as never, { ...notice, userIds: [] })).toBe(false);
  });
});
