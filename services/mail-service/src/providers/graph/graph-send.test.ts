import { afterEach, describe, expect, it, vi } from "vitest";

import { GraphProvider, graphSendMailBody } from "./graph-provider.js";

describe("Graph sendMail", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("kodiert die MIME-Nachricht als Base64", () => {
    const mime = Buffer.from("From: a@b.de\r\nSubject: Angebot\r\n\r\nHallo");
    expect(graphSendMailBody(mime)).toBe(mime.toString("base64"));
    expect(Buffer.from(graphSendMailBody(mime), "base64").toString()).toContain("Subject: Angebot");
  });

  it("schickt Base64 an /sendMail, auch mit PDF-Anhang", async () => {
    const calls: { url: string; body: string; type: string }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      calls.push({ url, body: String(init.body), type: new Headers(init.headers).get("content-type") ?? "" });
      return new Response(null, { status: 202 });
    });
    const provider = new GraphProvider({ oauthAccessToken: "t", targetMailboxAddress: null } as never);
    await provider.sendMessage({
      from: { address: "max@example.com", name: "Max" },
      to: [{ address: "kunde@example.com", name: null }],
      subject: "Angebot AN-1",
      text: "Hallo",
      html: null,
      attachments: [{ filename: "Angebot_AN-1.pdf", contentType: "application/pdf", content: Buffer.from("%PDF-1.7") }],
    } as never);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toMatch(/\/sendMail$/);
    expect(calls[0].type).toBe("text/plain");
    expect(calls[0].body).toMatch(/^[A-Za-z0-9+/=]+$/);
    const decoded = Buffer.from(calls[0].body, "base64").toString();
    expect(decoded).toContain("Subject: Angebot AN-1");
    expect(decoded).toContain("Angebot_AN-1.pdf");
  });
});
