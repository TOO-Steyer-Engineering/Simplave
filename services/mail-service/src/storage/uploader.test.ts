import { afterEach, describe, expect, it, vi } from "vitest";

import { downloadAttachmentBlob } from "./uploader.js";

describe("downloadAttachmentBlob", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("lädt den Blob mit Service-Key und kodiertem Pfad", async () => {
    const fetchMock = vi.fn(async () => new Response(new Uint8Array([1, 2, 3])));
    vi.stubGlobal("fetch", fetchMock);
    const buf = await downloadAttachmentBlob(
      { storageUrl: "http://storage:5000/", storageServiceKey: "key" },
      "mail-attachments",
      "tenant/t1/m1/Angebot AN-1.pdf",
    );
    expect([...buf]).toEqual([1, 2, 3]);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://storage:5000/object/authenticated/mail-attachments/tenant/t1/m1/Angebot%20AN-1.pdf");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer key");
  });

  it("wirft bei Fehlerstatus", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("nope", { status: 404 })));
    await expect(
      downloadAttachmentBlob({ storageUrl: "http://s", storageServiceKey: "k" }, "b", "p"),
    ).rejects.toThrow(/404/);
  });
});
