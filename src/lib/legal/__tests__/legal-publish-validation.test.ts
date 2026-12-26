/**
 * Legal Publish Validation – Unit tests
 * Spec: easy_erp_p1_1_jurisdiction_publish_validation_admin_exposure_cursor_spec.json
 */

import { describe, it, expect, vi } from "vitest";
import {
  validateJurisdictionDocumentForPublish,
  getResolvedJurisdictionInfo,
} from "../resolvers";

function createMockSupabase(overrides?: {
  version?: Record<string, unknown> | null;
  doc?: Record<string, unknown> | null;
  locales?: Array<{ locale: string; title: string; content_markdown: string; status: string }>;
  publisher?: Record<string, unknown> | null;
  tenantProfile?: { jurisdiction_code: string } | null;
}) {
  const makeThenable = (data: unknown) => {
    const p = { data, error: null as null };
    return Object.assign(
      {
        select: () => makeThenable(data),
        eq: () => makeThenable(data),
        limit: () => makeThenable(data),
        single: () => makeThenable(data),
      },
      { then: (fn: (v: typeof p) => unknown) => Promise.resolve(p).then(fn), catch: () => makeThenable(data) }
    );
  };
  const chain = makeThenable;

  const schema = vi.fn(() => ({
    from: vi.fn((table: string) => {
      if (table === "legal_document_versions")
        return chain(overrides?.version ?? null);
      if (table === "legal_documents") return chain(overrides?.doc ?? null);
      if (table === "legal_document_locales")
        return chain(overrides?.locales ?? []);
      if (table === "system_publishers")
        return chain(overrides?.publisher ?? null);
      if (table === "tenant_legal_profiles")
        return chain(overrides?.tenantProfile ?? null);
      return chain(null);
    }),
  }));

  return {
    schema,
    from: vi.fn(),
    rpc: vi.fn(),
  } as unknown as Awaited<ReturnType<typeof import("@/lib/database/server").createClient>>;
}

describe("validateJurisdictionDocumentForPublish", () => {
  it("returns error when required provider fields are missing", async () => {
    const supabase = createMockSupabase({
      version: {
        id: "v1",
        legal_document_id: "d1",
        jurisdiction_code: "DE",
        status: "draft",
        effective_from: "2025-01-01",
      },
      doc: {
        id: "d1",
        jurisdiction_code: "DE",
        document_kind: "legal_notice",
      },
      locales: [
        {
          locale: "de",
          title: "Impressum",
          content_markdown: "# Impressum\n\nInhalt",
          status: "published",
        },
      ],
      publisher: {
        legal_name: "Test GmbH",
        legal_form: null,
        street: "Str. 1",
        postal_code: "10115",
        city: "Berlin",
        country_code: "DE",
        contact_email: "test@test.de",
        representatives: null,
      },
    });

    const result = await validateJurisdictionDocumentForPublish(
      supabase,
      "v1",
      "DE",
      "legal_notice"
    );

    expect(result.isPublishable).toBe(false);
    expect(result.errors.some((e) => e.includes("representatives"))).toBe(true);
  });

  it("returns error when locale is not allowed for jurisdiction", async () => {
    const supabase = createMockSupabase({
      version: {
        id: "v1",
        legal_document_id: "d1",
        jurisdiction_code: "GB",
        status: "draft",
        effective_from: null,
      },
      doc: {
        id: "d1",
        jurisdiction_code: "GB",
        document_kind: "privacy_notice",
      },
      locales: [
        {
          locale: "de",
          title: "Privacy",
          content_markdown: "# Privacy",
          status: "published",
        },
      ],
      publisher: {
        registered_name: "Test Ltd",
        registered_office_address: "1 Street, London",
        contact_email: "test@test.co.uk",
      },
    });

    const result = await validateJurisdictionDocumentForPublish(
      supabase,
      "v1",
      "GB",
      "privacy_notice"
    );

    expect(result.isPublishable).toBe(false);
    expect(result.errors.some((e) => e.includes("locale") || e.includes("GB"))).toBe(true);
  });

  it("returns error when privacy_notice lacks effective_from", async () => {
    const supabase = createMockSupabase({
      version: {
        id: "v1",
        legal_document_id: "d1",
        jurisdiction_code: "GB",
        status: "draft",
        effective_from: null,
      },
      doc: {
        id: "d1",
        jurisdiction_code: "GB",
        document_kind: "privacy_notice",
      },
      locales: [
        {
          locale: "en",
          title: "Privacy notice",
          content_markdown: "# Privacy notice\n\nWho we are\nWhat data we use",
          status: "published",
        },
      ],
      publisher: {
        registered_name: "Test Ltd",
        registered_office_address: "1 Street, London",
        contact_email: "test@test.co.uk",
      },
    });

    const result = await validateJurisdictionDocumentForPublish(
      supabase,
      "v1",
      "GB",
      "privacy_notice"
    );

    expect(result.isPublishable).toBe(false);
    expect(result.errors.some((e) => e.includes("effective_from"))).toBe(true);
  });
});

describe("getResolvedJurisdictionInfo", () => {
  it("returns tenant_override when tenant legal profile exists", async () => {
    const supabase = createMockSupabase({
      tenantProfile: { jurisdiction_code: "AT" },
    });
    const result = await getResolvedJurisdictionInfo(
      supabase,
      "tenant-123",
      null,
      "de"
    );
    expect(result.jurisdictionCode).toBe("AT");
    expect(result.resolutionSource).toBe("tenant_override");
  });

  it("returns company_country when supported company country exists", async () => {
    const supabase = createMockSupabase({
      tenantProfile: null,
    });
    const result = await getResolvedJurisdictionInfo(
      supabase,
      null,
      "CH",
      "de"
    );
    expect(result.jurisdictionCode).toBe("CH");
    expect(result.resolutionSource).toBe("company_country");
  });

  it("returns locale_default for en -> GB", async () => {
    const supabase = createMockSupabase({
      tenantProfile: null,
    });
    const result = await getResolvedJurisdictionInfo(
      supabase,
      null,
      null,
      "en"
    );
    expect(result.jurisdictionCode).toBe("GB");
    expect(result.resolutionSource).toBe("locale_default");
  });

  it("CH with locale fr remains jurisdiction CH when tenant has CH profile", async () => {
    const supabase = createMockSupabase({
      tenantProfile: { jurisdiction_code: "CH" },
    });
    const result = await getResolvedJurisdictionInfo(
      supabase,
      "tenant-1",
      null,
      "fr"
    );
    expect(result.jurisdictionCode).toBe("CH");
    expect(result.resolutionSource).toBe("tenant_override");
  });
});
