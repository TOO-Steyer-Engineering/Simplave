import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("@/lib/server/request-context", () => ({
  resolveEffectiveTenantId: async () => "t1",
}));

vi.mock("@/lib/database/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) },
  }),
}));

vi.mock("@/lib/tasks/tenant-tasks-service", () => ({
  getTenantTaskById: async () => ({ id: "task-1", status: "open" }),
}));

const executeAttachmentUpload = vi.fn();

vi.mock("@/lib/documents/attachment-storage-actions", () => ({
  executeAttachmentUpload: (...args: unknown[]) => executeAttachmentUpload(...args),
  executeAttachmentRemove: vi.fn(),
  executeAttachmentReplace: vi.fn(),
}));

import { uploadTaskAttachments } from "@/app/(main)/dashboard/tasks/_actions/task-attachments";

function fdWithFiles(...names: string[]) {
  const fd = new FormData();
  fd.set("documentId", "task-1");
  fd.set("documentStatus", "open");
  for (const name of names) {
    fd.append("file", new File(["x"], name, { type: "application/pdf" }));
  }
  return fd;
}

describe("uploadTaskAttachments", () => {
  beforeEach(() => {
    executeAttachmentUpload.mockReset();
  });

  it("lädt zwei Dateien nacheinander hoch", async () => {
    executeAttachmentUpload.mockResolvedValue({ success: true, attachmentId: "a1", error: null });

    const result = await uploadTaskAttachments(fdWithFiles("a.pdf", "b.pdf"));

    expect(executeAttachmentUpload).toHaveBeenCalledTimes(2);
    expect(result).toEqual({ success: true, uploaded: 2, failed: [] });
  });

  it("stoppt bei max_count_reached und behält den ersten Upload", async () => {
    executeAttachmentUpload
      .mockResolvedValueOnce({ success: true, attachmentId: "a1", error: null })
      .mockResolvedValueOnce({ success: false, attachmentId: null, error: "max_count_reached" });

    const result = await uploadTaskAttachments(fdWithFiles("ok.pdf", "full.pdf"));

    expect(executeAttachmentUpload).toHaveBeenCalledTimes(2);
    expect(result).toEqual({
      success: true,
      uploaded: 1,
      failed: [{ name: "full.pdf", error: "max_count_reached" }],
    });
  });
});
