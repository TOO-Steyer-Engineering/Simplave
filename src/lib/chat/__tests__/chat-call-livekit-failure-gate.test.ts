/** @vitest-environment node */
import { describe, expect, it } from "vitest";

import { createChatCallLivekitFailureGate } from "../chat-call-livekit-failure-gate";

describe("createChatCallLivekitFailureGate", () => {
  it("erlaubt genau eine Failure-Behandlung pro callId", () => {
    const gate = createChatCallLivekitFailureGate();
    gate.syncActiveCall("call-1");

    expect(gate.tryClaimFailure("call-1")).toBe(true);
    expect(gate.tryClaimFailure("call-1")).toBe(false);
  });

  it("setzt den Claim beim Call-Wechsel zurück", () => {
    const gate = createChatCallLivekitFailureGate();
    gate.syncActiveCall("call-1");
    expect(gate.tryClaimFailure("call-1")).toBe(true);

    gate.syncActiveCall("call-2");
    expect(gate.tryClaimFailure("call-2")).toBe(true);
    expect(gate.tryClaimFailure("call-2")).toBe(false);
  });

  it("schützt Catch und Mid-call-Effect vor Doppel-Claims", () => {
    const gate = createChatCallLivekitFailureGate();
    gate.syncActiveCall("call-1");

    const catchClaimed = gate.tryClaimFailure("call-1");
    const effectClaimed = gate.tryClaimFailure("call-1");

    expect(catchClaimed).toBe(true);
    expect(effectClaimed).toBe(false);
  });

  it("setzt den Claim zurück wenn der aktive Call endet", () => {
    const gate = createChatCallLivekitFailureGate();
    gate.syncActiveCall("call-1");
    expect(gate.tryClaimFailure("call-1")).toBe(true);

    gate.syncActiveCall(null);
    gate.syncActiveCall("call-1");
    expect(gate.tryClaimFailure("call-1")).toBe(true);
  });
});
