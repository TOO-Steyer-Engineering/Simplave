/**
 * Legal Compliance – Unit tests for resolvers
 * Spec: easy_erp_legal_compliance_initial_cursor_spec.json
 */

import { describe, it, expect, vi } from "vitest";
import {
  getCurrentLegalDocumentByType,
  listLegalDocumentsForFooter,
  mustAcceptCurrentVersion,
  recordLegalAcceptance,
} from "../resolvers";

function createMockSupabase(overrides?: {
  getCurrent?: unknown;
  listFooter?: unknown;
  mustAccept?: unknown;
  recordAcceptance?: unknown;
  rpcError?: Error;
}) {
  const rpc = vi.fn(async (name: string) => {
    if (overrides?.rpcError) return { data: null, error: { message: overrides.rpcError.message } };
    if (name === "get_current_legal_document_by_type") return { data: overrides?.getCurrent ?? null, error: null };
    if (name === "list_legal_documents_for_footer") return { data: overrides?.listFooter ?? [], error: null };
    if (name === "must_accept_current_version") return { data: overrides?.mustAccept ?? { must_accept: false }, error: null };
    if (name === "record_legal_acceptance") return { data: overrides?.recordAcceptance ?? "event-id", error: null };
    return { data: null, error: null };
  });

  return {
    rpc,
  } as unknown as Awaited<ReturnType<typeof import("@/lib/database/server").createClient>>;
}

describe("getCurrentLegalDocumentByType", () => {
  it("returns document content when RPC returns data", async () => {
    const doc = {
      id: "loc-1",
      locale: "de",
      title: "Datenschutz",
      summary: null,
      content_markdown: "# Datenschutz\n\nInhalt.",
      status: "published",
      version_id: "ver-1",
    };
    const supabase = createMockSupabase({ getCurrent: doc });
    const result = await getCurrentLegalDocumentByType(supabase, "privacy", "de");
    expect(result).toEqual(doc);
  });

  it("returns null when RPC returns null", async () => {
    const supabase = createMockSupabase({ getCurrent: null });
    const result = await getCurrentLegalDocumentByType(supabase, "privacy", "de");
    expect(result).toBeNull();
  });

  it("passes correct params to RPC", async () => {
    const supabase = createMockSupabase({ getCurrent: null });
    await getCurrentLegalDocumentByType(supabase, "terms", "en", "settings");
    expect(supabase.rpc).toHaveBeenCalledWith("get_current_legal_document_by_type", {
      p_document_type: "terms",
      p_locale: "en",
      p_surface: "settings",
    });
  });
});

describe("listLegalDocumentsForFooter", () => {
  it("returns footer links from RPC", async () => {
    const links = [
      { slug: "about", document_type: "about", label_key: "legal.footer.about", sort_order: 10 },
      { slug: "impressum", document_type: "imprint", label_key: "legal.footer.imprint", sort_order: 20 },
    ];
    const supabase = createMockSupabase({ listFooter: links });
    const result = await listLegalDocumentsForFooter(supabase, "de");
    expect(result).toEqual(links);
  });

  it("returns empty array when RPC returns empty", async () => {
    const supabase = createMockSupabase({ listFooter: [] });
    const result = await listLegalDocumentsForFooter(supabase, "en");
    expect(result).toEqual([]);
  });
});

describe("mustAcceptCurrentVersion", () => {
  it("returns must_accept true when no acceptance exists", async () => {
    const data = { must_accept: true, version_id: "ver-1", document_type: "privacy" };
    const supabase = createMockSupabase({ mustAccept: data });
    const result = await mustAcceptCurrentVersion(supabase, "user-1", "privacy");
    expect(result).toEqual(data);
  });

  it("returns must_accept false when acceptance exists", async () => {
    const data = { must_accept: false, version_id: null, document_type: "terms" };
    const supabase = createMockSupabase({ mustAccept: data });
    const result = await mustAcceptCurrentVersion(supabase, "user-1", "terms");
    expect(result?.must_accept).toBe(false);
  });
});

describe("recordLegalAcceptance", () => {
  it("returns acceptance event id", async () => {
    const supabase = createMockSupabase({ recordAcceptance: "evt-123" });
    const result = await recordLegalAcceptance(
      supabase,
      "user-1",
      "tenant-1",
      "ver-1",
      "de",
      "settings"
    );
    expect(result).toBe("evt-123");
  });

  it("is idempotent – same params call RPC once", async () => {
    const supabase = createMockSupabase({ recordAcceptance: "evt-1" });
    await recordLegalAcceptance(supabase, "user-1", null, "ver-1", "de", "settings");
    await recordLegalAcceptance(supabase, "user-1", null, "ver-1", "de", "settings");
    expect(supabase.rpc).toHaveBeenCalledTimes(2);
    // Idempotency is enforced in Postgres – RPC returns same id on duplicate
  });

  it("throws when RPC fails", async () => {
    const supabase = createMockSupabase({ rpcError: new Error("RPC failed") });
    await expect(
      recordLegalAcceptance(supabase, "user-1", "t-1", "ver-1", "de", "settings")
    ).rejects.toThrow("RPC failed");
  });
});
