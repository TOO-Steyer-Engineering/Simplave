import { afterEach, describe, expect, it } from "vitest";
import {
  forgetToastSources,
  rememberToastSource,
  wasToastSourceRemembered,
} from "@/lib/notifications/live-toast-dedupe";

describe("live-toast-dedupe", () => {
  afterEach(() => {
    forgetToastSources();
  });

  it("erinnert source_type + source_id", () => {
    expect(wasToastSourceRemembered("FINANCE_PAYMENT_BOOKED", "pay-1")).toBe(false);
    rememberToastSource("FINANCE_PAYMENT_BOOKED", "pay-1");
    expect(wasToastSourceRemembered("FINANCE_PAYMENT_BOOKED", "pay-1")).toBe(true);
    expect(wasToastSourceRemembered("FINANCE_PAYMENT_BOOKED", "pay-2")).toBe(false);
  });

  it("ignoriert leere source_id", () => {
    rememberToastSource("ATLAS_RESEARCH", "");
    expect(wasToastSourceRemembered("ATLAS_RESEARCH", "")).toBe(false);
  });
});
