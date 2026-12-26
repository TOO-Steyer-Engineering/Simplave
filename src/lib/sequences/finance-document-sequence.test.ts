import { describe, expect, it, vi } from "vitest";
import {
  deterministicFinanceNumberFallback,
  resolveFinanceDocumentNumber,
} from "./finance-document-sequence";

describe("deterministicFinanceNumberFallback", () => {
  it("formats prefix, current year and id tail", () => {
    const y = new Date().getFullYear();
    const s = deterministicFinanceNumberFallback("X", "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee");
    expect(s).toBe(`X-${y}-AAAAAAAA`);
  });
});

describe("resolveFinanceDocumentNumber", () => {
  it("returns trimmed explicit user value without calling RPC", async () => {
    const rpc = vi.fn();
    const supabase = { rpc } as never;
    const n = await resolveFinanceDocumentNumber(supabase, {
      sequenceType: "order",
      explicitFromUser: "  MAN-1  ",
      idForFallback: "unused",
      fallbackPrefix: "X",
    });
    expect(n).toBe("MAN-1");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("uses try_next_core_sequence_number when explicit empty", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: "SEQ-0007", error: null });
    const supabase = { rpc } as never;
    const n = await resolveFinanceDocumentNumber(supabase, {
      sequenceType: "dunning",
      explicitFromUser: "   ",
      idForFallback: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      fallbackPrefix: "MAH",
    });
    expect(n).toBe("SEQ-0007");
    expect(rpc).toHaveBeenCalledWith("try_next_core_sequence_number", {
      p_type: "dunning",
      p_site_id: null,
      p_context: {},
    });
  });

  it("uses deterministic fallback when RPC returns null", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: null });
    const supabase = { rpc } as never;
    const y = new Date().getFullYear();
    const n = await resolveFinanceDocumentNumber(supabase, {
      sequenceType: "delivery_note",
      explicitFromUser: null,
      idForFallback: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
      fallbackPrefix: "LS",
    });
    expect(n).toBe(`LS-${y}-BBBBBBBB`);
  });
});
