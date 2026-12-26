/**
 * Legal P1.3 – Content Pack, Glossary, Legal Ops Dashboard
 * Spec: easy_erp_p1_3_jurisdiction_content_pack_completion_legal_ops_cursor_spec.json
 */

import { describe, it, expect, vi } from "vitest";
import {
  getJurisdictionContentPackCompleteness,
  getGlossaryCompleteness,
  getLegalOpsDashboard,
} from "../resolvers";

function createMockSupabase(overrides?: {
  requirements?: Array<Record<string, unknown>>;
  docs?: Array<Record<string, unknown>>;
  version?: Record<string, unknown> | null;
  locales?: Array<Record<string, unknown>>;
  templates?: Array<Record<string, unknown>>;
  glossaryEntries?: Array<Record<string, unknown>>;
  publisher?: Record<string, unknown> | null;
  notices?: Array<Record<string, unknown>>;
}) {
  const makeChain = (data: unknown) => {
    const p = { data, error: null as null };
    return Object.assign(
      {
        select: () => makeChain(data),
        eq: () => makeChain(data),
        in: () => makeChain(data),
        neq: () => makeChain(data),
        order: () => makeChain(data),
        limit: () => makeChain(data),
        single: () => makeChain(data),
        maybeSingle: () => makeChain(data),
      },
      { then: (fn: (v: typeof p) => unknown) => Promise.resolve(p).then(fn), catch: () => makeChain(data) }
    );
  };

  const schema = vi.fn(() => ({
    from: vi.fn((table: string) => {
      if (table === "legal_content_pack_requirements")
        return makeChain(overrides?.requirements ?? []);
      if (table === "legal_documents") return makeChain(overrides?.docs ?? []);
      if (table === "legal_document_versions")
        return makeChain(overrides?.version ?? null);
      if (table === "legal_document_locales")
        return makeChain(overrides?.locales ?? []);
      if (table === "legal_template_packs")
        return makeChain(overrides?.templates ?? []);
      if (table === "legal_glossary_entries")
        return makeChain(overrides?.glossaryEntries ?? []);
      if (table === "system_publishers")
        return makeChain(overrides?.publisher ?? null);
      if (table === "third_party_notices")
        return makeChain(overrides?.notices ?? []);
      if (table === "legal_content_packs")
        return makeChain({ pack_status: "draft" });
      return makeChain(null);
    }),
  }));

  return {
    schema,
    from: vi.fn(),
    rpc: vi.fn(),
  } as unknown as Awaited<ReturnType<typeof import("@/lib/database/server").createClient>>;
}

describe("getJurisdictionContentPackCompleteness", () => {
  it("returns missing when required doc absent", async () => {
    const supabase = createMockSupabase({
      requirements: [
        { document_kind: "legal_notice", section_key: "provider_identity", requirement_level: "required" },
      ],
      docs: [],
      version: null,
    });

    const result = await getJurisdictionContentPackCompleteness(supabase, "DE");

    const legalNotice = result.find((r) => r.documentKind === "legal_notice");
    expect(legalNotice).toBeDefined();
    expect(legalNotice?.status).toBe("missing");
  });

  it("returns partial when required sections incomplete", async () => {
    const supabase = createMockSupabase({
      requirements: [
        { document_kind: "legal_notice", section_key: "provider_identity", requirement_level: "required", label: { en: "Provider identity" } },
        { document_kind: "legal_notice", section_key: "software_manufacturer_note", requirement_level: "required", label: { en: "Software manufacturer" } },
      ],
      docs: [{ id: "d1", document_kind: "legal_notice" }],
      version: { id: "v1", status: "published", contains_placeholder_content: false },
      locales: [{ content_markdown: "Provider: Test GmbH. Contact: test@test.de." }],
    });

    const result = await getJurisdictionContentPackCompleteness(supabase, "DE");

    const legalNotice = result.find((r) => r.documentKind === "legal_notice");
    expect(legalNotice).toBeDefined();
    expect(legalNotice?.requiredSectionsPresent).toBeLessThan(legalNotice?.requiredSectionsTotal ?? 0);
  });
});

describe("getGlossaryCompleteness", () => {
  it("returns complete only when all required entries exist", async () => {
    const supabase = createMockSupabase({
      glossaryEntries: [
        { glossary_key: "legal_notice", is_required: true, status: "published" },
        { glossary_key: "privacy_notice", is_required: true, status: "published" },
      ],
    });

    const result = await getGlossaryCompleteness(supabase, "DE");

    expect(result.jurisdictionCode).toBe("DE");
    expect(result.requiredEntriesTotal).toBe(2);
    expect(result.requiredEntriesPresent).toBe(2);
    expect(result.status).toBe("complete");
  });
});

describe("getLegalOpsDashboard", () => {
  it("returns all 10 jurisdictions in correct order", async () => {
    const supabase = createMockSupabase({
      requirements: [],
      docs: [],
      glossaryEntries: [],
      publisher: { legal_name: "Test", street: "S", postal_code: "1", city: "C", country_code: "DE", contact_email: "t@t.de" },
      notices: [{ id: "n1" }],
    });

    const result = await getLegalOpsDashboard(supabase);

    expect(result.length).toBe(10);
    expect(result.map((r) => r.jurisdictionCode)).toEqual([
      "DE", "AT", "CH", "GB", "ES", "FR", "IT", "NL", "PL", "RU",
    ]);
  });
});
