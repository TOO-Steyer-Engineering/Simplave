import { describe, expect, it, vi } from "vitest";
import { sanitizeFolderKey } from "@/lib/files/cases-space";
import { searchFileEntityId } from "../search-file-entity-id.server";
import { syncProjectFileSearchIndex } from "../index-project-file.server";

describe("syncProjectFileSearchIndex", () => {
  it("Ordner und Pfad außerhalb Projekte/ sind no-op", async () => {
    const rpc = vi.fn();
    await syncProjectFileSearchIndex({
      supabase: { rpc, from: vi.fn() } as never,
      tenantId: "t",
      spacePath: "Projekte/Haus-A/ordner",
      itemId: "id1",
      isFolder: true,
      op: "upsert",
    });
    expect(rpc).not.toHaveBeenCalled();

    await syncProjectFileSearchIndex({
      supabase: { rpc, from: vi.fn() } as never,
      tenantId: "t",
      spacePath: "Mail/a.pdf",
      itemId: "id1",
      isFolder: false,
      op: "upsert",
    });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("upsert ruft RPC mit UUID v5", async () => {
    const rpc = vi.fn().mockResolvedValue({ error: null });
    const projectId = "11111111-1111-4111-8111-111111111111";
    const from = vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({
        data: [{ id: projectId, name: "Haus A" }],
      }),
    }));
    const key = sanitizeFolderKey("Haus A");
    await syncProjectFileSearchIndex({
      supabase: { rpc, from } as never,
      tenantId: "t",
      spacePath: `Projekte/${key}/Mail/a.pdf`,
      itemId: "drive1!fileA",
      isFolder: false,
      op: "upsert",
    });
    expect(rpc).toHaveBeenCalledWith(
      "upsert_file_document",
      expect.objectContaining({
        p_entity_id: searchFileEntityId("drive1!fileA"),
        p_project_id: projectId,
      }),
    );
  });
});
