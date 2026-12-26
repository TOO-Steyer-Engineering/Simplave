import { beforeEach, describe, expect, it, vi } from "vitest";

const update = vi.fn(async (_values?: Record<string, unknown>) => ({ error: null }));
const eq = vi.fn(() => ({ error: null }));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("@/lib/server/request-context", () => ({
  resolveEffectiveTenantId: async () => "t1",
}));

vi.mock("@/lib/database/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) },
    from: (name: string) => {
      if (name === "tenant_settings") {
        return {
          update: (values: Record<string, unknown>) => {
            update(values);
            return { eq };
          },
        };
      }
      throw new Error(name);
    },
  }),
}));

vi.mock("@/lib/permissions/requirePermission", () => ({
  hasPermission: async () => true,
  PERMISSION_KEYS: { DOCUMENTS_PLATFORM_MANAGE: "documents.platform.manage" },
}));

import { saveDocumentsModuleSettings } from "../actions";

describe("saveDocumentsModuleSettings", () => {
  beforeEach(() => {
    update.mockClear();
    eq.mockClear();
  });

  it("schreibt nur wirksame Schalter und lässt Platzhalter-Spalten unangetastet", async () => {
    const result = await saveDocumentsModuleSettings({
      documents_module_enabled: true,
      documents_ingress_manual_upload_enabled: true,
      documents_hub_sidebar_enabled: false,
    });
    expect(result).toEqual({ ok: true });
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        documents_module_enabled: true,
        documents_ingress_manual_upload_enabled: true,
        documents_hub_sidebar_enabled: false,
        documents_mode: "basic",
        documents_storage_mode: "internal",
        documents_ki_fallback_mode: "forbidden",
      }),
    );
    const payload = update.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(payload).not.toHaveProperty("documents_jurisdiction_country_code");
    expect(payload).not.toHaveProperty("documents_ocr_config_enabled");
    expect(payload).not.toHaveProperty("documents_default_confidentiality");
    expect(payload).not.toHaveProperty("documents_retention_default_policy_code");
    expect(eq).toHaveBeenCalledWith("tenant_id", "t1");
  });
});
