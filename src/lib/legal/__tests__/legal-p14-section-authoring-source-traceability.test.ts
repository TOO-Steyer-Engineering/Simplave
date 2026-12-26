/**
 * Legal P1.4 – Section Authoring & Source Traceability
 * Spec: easy_erp_p1_4_country_specific_legal_text_authoring_source_traceability_cursor_spec.json
 */

import { describe, it, expect, vi } from "vitest";
import { isAllowedSectionKey } from "../section-keys";
import {
  getLegalDocumentSections,
  getLegalSourceTraceability,
  getTerminologyReviewMatrix,
  getLegalReviewPackage,
} from "../resolvers";

describe("isAllowedSectionKey", () => {
  it("allows valid privacy_notice section keys", () => {
    expect(isAllowedSectionKey("privacy_notice", "controller_or_operator")).toBe(true);
    expect(isAllowedSectionKey("privacy_notice", "processing_purposes")).toBe(true);
    expect(isAllowedSectionKey("privacy_notice", "rights")).toBe(true);
  });

  it("rejects invalid section_key for document kind", () => {
    expect(isAllowedSectionKey("privacy_notice", "invalid_key")).toBe(false);
    expect(isAllowedSectionKey("legal_notice", "processing_purposes")).toBe(false);
    expect(isAllowedSectionKey("terms", "provider_identity")).toBe(false);
  });

  it("allows valid legal_notice section keys", () => {
    expect(isAllowedSectionKey("legal_notice", "provider_identity")).toBe(true);
    expect(isAllowedSectionKey("legal_notice", "contact")).toBe(true);
  });

  it("allows valid terms section keys", () => {
    expect(isAllowedSectionKey("terms", "scope")).toBe(true);
    expect(isAllowedSectionKey("terms", "liability")).toBe(true);
  });
});

describe("getLegalDocumentSections", () => {
  it("returns required sections with source flags", async () => {
    const sections = [
      {
        id: "s1",
        section_key: "controller_or_operator",
        section_label: "Controller",
        is_required: true,
        status: "draft",
        contains_placeholder_content: false,
      },
    ];
    const supabase = {
      schema: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                order: vi.fn().mockResolvedValue({ data: sections, error: null }),
              }),
            }),
          }),
        }),
      }),
    } as unknown as Awaited<ReturnType<typeof import("@supabase/supabase-js").createClient>>;

    const countChain = {
      eq: vi.fn().mockResolvedValue({ count: 1, error: null }),
    };
    const schemaClient = supabase.schema as unknown as (name: string) => { from: ReturnType<typeof vi.fn> };
    schemaClient("legal").from = vi.fn().mockImplementation((table: string) => {
      if (table === "legal_section_sources") {
        return {
          select: vi.fn().mockReturnValue(countChain),
        };
      }
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              order: vi.fn().mockResolvedValue({ data: sections, error: null }),
            }),
          }),
        }),
      };
    });

    const result = await getLegalDocumentSections(supabase, "v1", "de");
    expect(result).toHaveLength(1);
    expect(result[0].sectionKey).toBe("controller_or_operator");
    expect(result[0].isRequired).toBe(true);
  });
});

describe("getLegalSourceTraceability", () => {
  it("returns sources for jurisdiction", async () => {
    const sources = [
      {
        id: "src1",
        source_type: "statute",
        source_title: "GDPR",
        source_url: "https://example.com",
        is_primary_source: true,
        checked_at: "2024-01-01T00:00:00Z",
      },
    ];
    const supabase = {
      schema: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              order: vi.fn().mockReturnValue({
                order: vi.fn().mockResolvedValue({ data: sources, error: null }),
              }),
            }),
          }),
        }),
      }),
    } as unknown as Awaited<ReturnType<typeof import("@supabase/supabase-js").createClient>>;

    const linkData = { source_role: "primary", needs_legal_review: true };
    const schemaClient = supabase.schema as unknown as (name: string) => { from: ReturnType<typeof vi.fn> };
    schemaClient("legal").from = vi.fn().mockImplementation((table: string) => {
      if (table === "legal_section_sources") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: linkData, error: null }),
              }),
            }),
          }),
        };
      }
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            order: vi.fn().mockReturnValue({
              order: vi.fn().mockResolvedValue({ data: sources, error: null }),
            }),
          }),
        }),
      };
    });

    const result = await getLegalSourceTraceability(supabase, "DE", null);
    expect(result).toHaveLength(1);
    expect(result[0].sourceTitle).toBe("GDPR");
  });
});

describe("getTerminologyReviewMatrix", () => {
  it("returns terminology items for jurisdiction", async () => {
    const items = [
      {
        term_key: "controller",
        preferred_label: "Verantwortlicher",
        alternate_labels: ["Data Controller"],
        status: "approved",
        source_confidence: "high",
      },
    ];
    const supabase = {
      schema: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              order: vi.fn().mockResolvedValue({ data: items, error: null }),
            }),
          }),
        }),
      }),
    } as unknown as Awaited<ReturnType<typeof import("@supabase/supabase-js").createClient>>;

    const result = await getTerminologyReviewMatrix(supabase, "DE");
    expect(result).toHaveLength(1);
    expect(result[0].termKey).toBe("controller");
    expect(result[0].preferredLabel).toBe("Verantwortlicher");
  });
});
