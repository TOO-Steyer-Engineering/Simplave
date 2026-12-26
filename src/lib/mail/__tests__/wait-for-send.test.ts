import { describe, expect, it } from "vitest";

import { waitForMailSend } from "@/lib/mail/wait-for-send";

function sequence(...states: Array<{ status: string | null; error: string | null } | null>) {
  let i = 0;
  return async () => states[Math.min(i++, states.length - 1)];
}

describe("waitForMailSend", () => {
  it("wartet, bis die Mail raus ist", async () => {
    const out = await waitForMailSend("m", {
      intervalMs: 1,
      fetchStatus: sequence({ status: "queued", error: null }, { status: "sending", error: null }, { status: "sent", error: null }),
    });
    expect(out).toEqual({ status: "sent" });
  });

  it("meldet den ersten Fehler des Postfachs sofort", async () => {
    const out = await waitForMailSend("m", {
      intervalMs: 1,
      fetchStatus: sequence({ status: "queued", error: null }, { status: "queued", error: "550 Relay denied" }),
    });
    expect(out).toEqual({ status: "error", error: "550 Relay denied", final: false });
  });

  it("endgültig gescheitert", async () => {
    const out = await waitForMailSend("m", { intervalMs: 1, fetchStatus: sequence({ status: "failed", error: "Auth" }) });
    expect(out).toEqual({ status: "error", error: "Auth", final: true });
  });

  it("noch in der Warteschlange nach der Wartezeit", async () => {
    const out = await waitForMailSend("m", { intervalMs: 1, timeoutMs: 10, fetchStatus: sequence({ status: "queued", error: null }) });
    expect(out).toEqual({ status: "pending" });
  });
});
