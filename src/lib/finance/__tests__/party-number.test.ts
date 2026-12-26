import { describe, expect, it, vi } from "vitest";
import { resolvePartyNumber } from "../party-number";

describe("resolvePartyNumber", () => {
  it("returns explicit user value when provided", async () => {
    const supabase = { rpc: vi.fn() } as never;
    const result = await resolvePartyNumber(supabase, {
      type: "customer",
      explicitFromUser: "  MY-99  ",
    });
    expect(result).toBe("MY-99");
  });

  it("uses core sequence when available", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: "C-00042", error: null });
    const supabase = { rpc } as never;
    const result = await resolvePartyNumber(supabase, {
      type: "customer",
      idForFallback: "00000000-0000-0000-0000-000000000099",
    });
    expect(result).toBe("C-00042");
  });

  it("uses tenant-scoped RPC for service role contexts", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: "V-00007", error: null });
    const supabase = { rpc } as never;
    const tenantId = "11111111-1111-1111-1111-111111111111";
    await resolvePartyNumber(supabase, {
      type: "vendor",
      tenantId,
      idForFallback: "seed",
    });
    expect(rpc).toHaveBeenCalledWith("try_next_core_sequence_number_for_tenant", {
      p_tenant_id: tenantId,
      p_type: "vendor",
      p_site_id: null,
    });
  });

  it("falls back to deterministic C-/V- prefix when no sequence configured", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: null });
    const supabase = { rpc } as never;
    const result = await resolvePartyNumber(supabase, {
      type: "vendor",
      idForFallback: "abcdef12-3456-7890-abcd-ef1234567890",
    });
    expect(result).toMatch(/^V-[A-F0-9]{8}$/);
  });

  it("falls back to deterministic K- prefix for contacts", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: null });
    const supabase = { rpc } as never;
    const result = await resolvePartyNumber(supabase, {
      type: "contact",
      idForFallback: "abcdef12-3456-7890-abcd-ef1234567890",
    });
    expect(result).toMatch(/^K-[A-F0-9]{8}$/);
  });
});
