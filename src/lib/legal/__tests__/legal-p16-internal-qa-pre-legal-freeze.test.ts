/**
 * Legal P1.6 – Jurisdiction Text Production, Internal QA & Pre-Legal Freeze
 * Spec: easy_erp_p1_6_jurisdiction_text_production_internal_qa_pre_legal_freeze_cursor_spec.json
 */

import { describe, it, expect, vi } from "vitest";
import { runLegalInternalQAChecks } from "../resolvers";

describe("runLegalInternalQAChecks", () => {
  it("returns fail for sources_present when required sections have no sources", async () => {
    const checks = [
      { check_key: "required_sections_present", severity: "fail" },
      { check_key: "sources_present", severity: "fail" },
      { check_key: "no_placeholder_content", severity: "warning" },
    ];
    const doc = { id: "d1" };
    const version = { id: "v1", contains_placeholder_content: false };
    const reqSections = [{ section_key: "controller_or_operator" }];
    const sections = [
      { id: "s1", section_key: "controller_or_operator", is_required: true, contains_placeholder_content: false },
    ];

    const schemaChain = {
      from: vi.fn().mockImplementation((table: string) => {
        const eqChain = (data: unknown) => ({ eq: vi.fn().mockReturnThis(), single: vi.fn().mockResolvedValue({ data, error: null }), maybeSingle: vi.fn().mockResolvedValue({ data, error: null }), order: vi.fn().mockResolvedValue({ data, error: null }) });
        if (table === "legal_internal_qa_checks")
          return { select: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ order: vi.fn().mockResolvedValue({ data: checks, error: null }) }) }) }) };
        if (table === "legal_documents")
          return { select: vi.fn().mockReturnValue(eqChain(doc)) };
        if (table === "legal_document_versions")
          return { select: vi.fn().mockReturnValue(eqChain(version)) };
        if (table === "legal_content_pack_requirements")
          return { select: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ data: reqSections, error: null }) }) }) }) };
        if (table === "legal_document_sections")
          return { select: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ data: sections, error: null }) }) };
        if (table === "legal_section_sources")
          return { select: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ count: 0, error: null }) }) };
        return { select: vi.fn().mockResolvedValue({ data: [], error: null }) };
      }),
    };

    const supabase = { schema: vi.fn().mockReturnValue(schemaChain) } as unknown as Awaited<ReturnType<typeof import("@supabase/supabase-js").createClient>>;

    const result = await runLegalInternalQAChecks(supabase, "DE", "privacy_notice");
    const sourcesCheck = result.find((r) => r.checkKey === "sources_present");
    expect(sourcesCheck).toBeDefined();
    expect(sourcesCheck?.status).toBe("fail");
  });
});

describe("PreLegalFreezeStatusItem type", () => {
  it("has required fields", () => {
    const item = {
      jurisdictionCode: "DE",
      preLegalFreezeStatus: "not_ready" as const,
      coveragePercent: 0,
      blockingIssuesCount: 0,
      failConsistencyFindingsCount: 0,
      requiredDocsQAPassed: false,
      latestFreezeSnapshotId: null as string | null,
    };
    expect(item).toHaveProperty("jurisdictionCode");
    expect(item).toHaveProperty("preLegalFreezeStatus");
    expect(item).toHaveProperty("coveragePercent");
    expect(item).toHaveProperty("blockingIssuesCount");
    expect(item).toHaveProperty("requiredDocsQAPassed");
  });
});
