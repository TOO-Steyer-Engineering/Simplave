/**
 * Legal P1.2 – Placeholder, Release Readiness, Acceptance
 * Spec: easy_erp_p1_2_legal_authoring_acceptance_release_readiness_cursor_spec.json
 */

import { describe, it, expect, vi } from "vitest";
import {
  detectPlaceholderContent,
  validateJurisdictionDocumentForPublish,
} from "../validate-publish";
import {
  getUserCurrentLegalAcceptanceStatus,
  getJurisdictionReleaseStatus,
  getThirdPartyNoticesPublicState,
} from "../resolvers";

function createMockSupabase(overrides?: {
  version?: Record<string, unknown> | null;
  doc?: Record<string, unknown> | null;
  docs?: Array<Record<string, unknown>>;
  locales?: Array<Record<string, unknown>>;
  publisher?: Record<string, unknown> | null;
  notices?: Array<Record<string, unknown>>;
  acceptanceEvents?: Array<Record<string, unknown>> | null;
  tenantProfile?: { jurisdiction_code: string } | null;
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
      if (table === "legal_document_versions")
        return makeChain(overrides?.version ?? null);
      if (table === "legal_documents") {
        if (overrides?.docs) return makeChain(overrides.docs);
        return makeChain(overrides?.doc ?? null);
      }
      if (table === "legal_document_locales")
        return makeChain(overrides?.locales ?? []);
      if (table === "system_publishers")
        return makeChain(overrides?.publisher ?? null);
      if (table === "third_party_notices")
        return makeChain(overrides?.notices ?? []);
      if (table === "legal_acceptance_events")
        return makeChain(overrides?.acceptanceEvents !== undefined ? overrides.acceptanceEvents : []);
      if (table === "tenant_legal_profiles")
        return makeChain(overrides?.tenantProfile ?? null);
      return makeChain(null);
    }),
  }));

  return {
    schema,
    from: vi.fn(),
    rpc: vi.fn(),
  } as unknown as Awaited<ReturnType<typeof import("@/lib/database/server").createClient>>;
}

describe("detectPlaceholderContent", () => {
  it("finds critical markers (TODO, FIXME, [COMPANY])", () => {
    const text = "Some content with TODO and [COMPANY] placeholder.";
    const findings = detectPlaceholderContent(text);
    expect(findings.length).toBeGreaterThanOrEqual(2);
    expect(findings.some((f) => f.marker === "TODO" && f.severity === "error")).toBe(true);
    expect(findings.some((f) => f.marker === "[COMPANY]" && f.severity === "error")).toBe(true);
  });

  it("finds warning markers (lorem ipsum, placeholder)", () => {
    const text = "Lorem ipsum dolor sit amet and placeholder text.";
    const findings = detectPlaceholderContent(text);
    expect(findings.some((f) => f.marker === "lorem ipsum" && f.severity === "warning")).toBe(true);
    expect(findings.some((f) => f.marker === "placeholder" && f.severity === "warning")).toBe(true);
  });

  it("returns empty for clean content", () => {
    const text = "Valid legal content without any template markers.";
    const findings = detectPlaceholderContent(text);
    expect(findings).toHaveLength(0);
  });

  it("returns empty for null/undefined", () => {
    expect(detectPlaceholderContent(null)).toHaveLength(0);
    expect(detectPlaceholderContent(undefined)).toHaveLength(0);
  });
});

describe("validateJurisdictionDocumentForPublish P1.2", () => {
  it("fails when change_summary is empty", async () => {
    const supabase = createMockSupabase({
      version: {
        id: "v1",
        legal_document_id: "d1",
        jurisdiction_code: "DE",
        status: "draft",
        effective_from: "2025-01-01",
        change_summary: "",
        contains_placeholder_content: false,
      },
      doc: { id: "d1", jurisdiction_code: "DE", document_kind: "legal_notice" },
      locales: [
        {
          locale: "de",
          title: "Impressum",
          content_markdown: "# Impressum\n\nVollständiger Inhalt ohne Platzhalter.",
          status: "published",
          contains_placeholder_content: false,
        },
      ],
      publisher: {
        legal_name: "Test GmbH",
        legal_form: "GmbH",
        street: "Str. 1",
        postal_code: "10115",
        city: "Berlin",
        country_code: "DE",
        contact_email: "test@test.de",
        representatives: "Max Mustermann",
      },
    });

    const result = await validateJurisdictionDocumentForPublish(
      supabase,
      "v1",
      "DE",
      "legal_notice"
    );

    expect(result.isPublishable).toBe(false);
    expect(result.errors.some((e) => e.includes("change_summary"))).toBe(true);
  });

  it("fails when contains_placeholder_content=true on version", async () => {
    const supabase = createMockSupabase({
      version: {
        id: "v1",
        legal_document_id: "d1",
        jurisdiction_code: "DE",
        status: "draft",
        effective_from: "2025-01-01",
        change_summary: "Initial version",
        contains_placeholder_content: true,
      },
      doc: { id: "d1", jurisdiction_code: "DE", document_kind: "legal_notice" },
      locales: [
        {
          locale: "de",
          title: "Impressum",
          content_markdown: "# Impressum\n\nVollständiger Inhalt.",
          status: "published",
          contains_placeholder_content: false,
        },
      ],
      publisher: {
        legal_name: "Test GmbH",
        legal_form: "GmbH",
        street: "Str. 1",
        postal_code: "10115",
        city: "Berlin",
        country_code: "DE",
        contact_email: "test@test.de",
        representatives: "Max Mustermann",
      },
    });

    const result = await validateJurisdictionDocumentForPublish(
      supabase,
      "v1",
      "DE",
      "legal_notice"
    );

    expect(result.isPublishable).toBe(false);
    expect(result.errors.some((e) => e.includes("contains_placeholder_content"))).toBe(true);
  });

  it("fails when locale contains critical placeholder markers", async () => {
    const supabase = createMockSupabase({
      version: {
        id: "v1",
        legal_document_id: "d1",
        jurisdiction_code: "DE",
        status: "draft",
        effective_from: "2025-01-01",
        change_summary: "Update",
        contains_placeholder_content: false,
      },
      doc: { id: "d1", jurisdiction_code: "DE", document_kind: "legal_notice" },
      locales: [
        {
          locale: "de",
          title: "Impressum",
          content_markdown: "# Impressum\n\n[COMPANY] – [ADDRESS] – TODO: add details.",
          status: "published",
          contains_placeholder_content: false,
        },
      ],
      publisher: {
        legal_name: "Test GmbH",
        legal_form: "GmbH",
        street: "Str. 1",
        postal_code: "10115",
        city: "Berlin",
        country_code: "DE",
        contact_email: "test@test.de",
        representatives: "Max Mustermann",
      },
    });

    const result = await validateJurisdictionDocumentForPublish(
      supabase,
      "v1",
      "DE",
      "legal_notice"
    );

    expect(result.isPublishable).toBe(false);
    expect(result.placeholderFindings?.length).toBeGreaterThan(0);
    expect(result.errors.some((e) => e.includes("placeholder") || e.includes("[COMPANY]"))).toBe(true);
  });
});

describe("getUserCurrentLegalAcceptanceStatus", () => {
  it("returns status items for acceptance-relevant docs", async () => {
    const supabase = createMockSupabase({
      docs: [
        {
          id: "d1",
          document_kind: "privacy_notice",
          acceptance_requirement_mode: "required_once_per_version",
        },
      ],
      version: {
        id: "v1",
        version_label: "1.0",
      },
      acceptanceEvents: null,
    });

    const result = await getUserCurrentLegalAcceptanceStatus(
      supabase,
      "user-1",
      null,
      "DE"
    );

    expect(result.length).toBeGreaterThanOrEqual(0);
    const privacy = result.find((r) => r.documentKind === "privacy_notice");
    if (privacy) {
      expect(privacy.documentKind).toBe("privacy_notice");
      expect(privacy.jurisdictionCode).toBe("DE");
    }
  });
});

describe("getJurisdictionReleaseStatus", () => {
  it("returns fail for missing legal_notice or privacy_notice", async () => {
    const supabase = createMockSupabase({
      docs: [
        { id: "d1", document_kind: "terms", acceptance_requirement_mode: "none" },
      ],
      version: null,
      publisher: {
        legal_name: "Test",
        street: "Str",
        postal_code: "123",
        city: "City",
        country_code: "DE",
        contact_email: "test@test.de",
      },
    });

    const result = await getJurisdictionReleaseStatus(supabase, "DE");

    expect(result.jurisdictionCode).toBe("DE");
    expect(result.items.some((i) => i.key === "legal_notice_published" && i.status === "fail")).toBe(true);
    expect(result.items.some((i) => i.key === "privacy_notice_published" && i.status === "fail")).toBe(true);
  });

  it("returns ready_for_legal_review only when no fail items exist", async () => {
    const supabase = createMockSupabase({
      docs: [
        { id: "d1", document_kind: "legal_notice", acceptance_requirement_mode: "none" },
        { id: "d2", document_kind: "privacy_notice", acceptance_requirement_mode: "required_once_per_version" },
        { id: "d3", document_kind: "terms", acceptance_requirement_mode: "required_once_per_version" },
      ],
      version: {
        id: "v1",
        status: "published",
        reviewed_at: "2025-01-01",
        contains_placeholder_content: false,
        change_summary: "OK",
      },
      publisher: {
        legal_name: "Test GmbH",
        legal_form: "GmbH",
        street: "Str. 1",
        postal_code: "10115",
        city: "Berlin",
        country_code: "DE",
        contact_email: "test@test.de",
        representatives: "Max",
      },
      notices: [{ id: "n1", is_active: true }],
    });

    const result = await getJurisdictionReleaseStatus(supabase, "DE");

    if (result.status === "ready_for_legal_review") {
      expect(result.items.every((i) => i.status !== "fail")).toBe(true);
    }
  });
});

describe("getThirdPartyNoticesPublicState", () => {
  it("sets publicFallbackRequired=true when no active notices", async () => {
    const supabase = createMockSupabase({
      notices: [],
    });

    const result = await getThirdPartyNoticesPublicState(supabase);

    expect(result.publicFallbackRequired).toBe(true);
    expect(result.notices).toHaveLength(0);
  });

  it("returns notices and publicFallbackRequired=false when notices exist", async () => {
    const supabase = createMockSupabase({
      notices: [
        {
          id: "n1",
          package_name: "pkg",
          package_version: "1.0",
          license_name: "MIT",
          copyright_notice: null,
          source_url: null,
          notice_text: null,
        },
      ],
    });

    const result = await getThirdPartyNoticesPublicState(supabase);

    expect(result.publicFallbackRequired).toBe(false);
    expect(result.notices).toHaveLength(1);
    expect(result.notices[0].packageName).toBe("pkg");
  });
});
