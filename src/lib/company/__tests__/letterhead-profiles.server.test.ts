import { beforeEach, describe, expect, it, vi } from "vitest";

const createClient = vi.hoisted(() => vi.fn());

vi.mock("@/lib/database/server", () => ({
  createClient,
}));

import { resolveLetterheadProfile } from "../letterhead-profiles.server";

type MockRows = {
  branding?: Record<string, unknown> | null;
  profile?: Record<string, unknown> | null;
  docTypeId?: string | null;
  signedUrl?: string;
};

function chainable(final: unknown) {
  const self: Record<string, unknown> = {};
  const ret = () => self;
  self.select = ret;
  self.eq = ret;
  self.maybeSingle = async () => final;
  return self;
}

function mockSupabase(rows: MockRows) {
  const coreFrom = (table: string) => {
    if (table === "company_branding") {
      return chainable({ data: rows.branding ?? null });
    }
    if (table === "document_letterhead_profiles") {
      return chainable({ data: rows.profile ?? null });
    }
    if (table === "files") {
      return chainable({ data: { storage_path: "tenant/letterhead/invoice/pdf/x.pdf" } });
    }
    return chainable({ data: null });
  };

  createClient.mockResolvedValue({
    schema: (name: string) => ({
      from: (table: string) => (name === "core" ? coreFrom(table) : chainable({ data: null })),
    }),
    storage: {
      from: () => ({
        createSignedUrl: async () => ({
          data: { signedUrl: rows.signedUrl ?? "https://example.test/file.pdf" },
        }),
      }),
    },
  });
}

describe("resolveLetterheadProfile", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("gibt leer zurück wenn Briefpapier deaktiviert ist", async () => {
    mockSupabase({
      branding: {
        letterhead_mode: "pdf",
        use_letterhead_pdf: false,
        letterhead_pdf_file_id: "file-1",
      },
    });

    const result = await resolveLetterheadProfile({
      tenantId: "tenant-1",
      documentTypeId: "dt-delivery",
    });

    expect(result.source).toBe("none");
    expect(result.useLetterhead).toBe(false);
  });

  it("bevorzugt dokumenttyp-spezifisches Profil vor globalem Fallback", async () => {
    mockSupabase({
      branding: {
        letterhead_mode: "pdf",
        use_letterhead_pdf: true,
        letterhead_pdf_file_id: "global-file",
      },
      profile: { file_id: "profile-file", html_template: null, source_format: "pdf" },
    });

    const result = await resolveLetterheadProfile({
      tenantId: "tenant-1",
      documentTypeId: "dt-delivery",
    });

    expect(result.source).toBe("profile");
    expect(result.fileId).toBe("profile-file");
    expect(result.pdfUrl).toBe("https://example.test/file.pdf");
  });

  it("nimmt gespeichertes HTML auch ohne Hintergrund-Schalter", async () => {
    mockSupabase({
      branding: {
        letterhead_mode: "html",
        use_letterhead_pdf: false,
        letterhead_html_template: "<p>{{company.name}}</p>{{document.body}}",
      },
      profile: null,
    });

    const result = await resolveLetterheadProfile({
      tenantId: "tenant-1",
      documentTypeId: "dt-quote",
    });

    expect(result.source).toBe("global");
    expect(result.htmlTemplate).toContain("{{company.name}}");
  });

  it("fällt auf globales Briefpapier zurück", async () => {
    mockSupabase({
      branding: {
        letterhead_mode: "pdf",
        use_letterhead_pdf: true,
        letterhead_pdf_file_id: "global-file",
      },
      profile: null,
    });

    const result = await resolveLetterheadProfile({
      tenantId: "tenant-1",
      documentTypeId: "dt-invoice",
    });

    expect(result.source).toBe("global");
    expect(result.fileId).toBe("global-file");
  });
});
