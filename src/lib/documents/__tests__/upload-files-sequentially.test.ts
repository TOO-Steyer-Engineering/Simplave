import { describe, expect, it, vi } from "vitest";
import { uploadFilesSequentially } from "@/lib/documents/upload-files-sequentially";

function file(name: string) {
  return new File(["x"], name, { type: "application/pdf" });
}

describe("uploadFilesSequentially", () => {
  it("lädt alle Dateien nacheinander hoch", async () => {
    const uploadOne = vi.fn(async () => ({ success: true, error: null }));
    const files = [file("a.pdf"), file("b.pdf"), file("c.pdf")];

    const result = await uploadFilesSequentially(files, uploadOne);

    expect(uploadOne).toHaveBeenCalledTimes(3);
    expect(uploadOne.mock.calls.map(([f]) => f.name)).toEqual(["a.pdf", "b.pdf", "c.pdf"]);
    expect(result).toEqual({ success: true, uploaded: 3, failed: [] });
  });

  it("bricht bei max_count_reached ab und behält bereits Hochgeladenes", async () => {
    const uploadOne = vi.fn(async (next: File) => {
      if (next.name === "a.pdf") return { success: true, error: null };
      return { success: false, error: "max_count_reached" };
    });
    const files = [file("a.pdf"), file("b.pdf"), file("c.pdf")];

    const result = await uploadFilesSequentially(files, uploadOne);

    expect(uploadOne).toHaveBeenCalledTimes(2);
    expect(result).toEqual({
      success: true,
      uploaded: 1,
      failed: [{ name: "b.pdf", error: "max_count_reached" }],
    });
  });

  it("zählt andere Fehler, lädt aber weiter", async () => {
    const uploadOne = vi.fn(async (next: File) => {
      if (next.name === "b.pdf") return { success: false, error: "storage_failed" };
      return { success: true, error: null };
    });

    const result = await uploadFilesSequentially(
      [file("a.pdf"), file("b.pdf"), file("c.pdf")],
      uploadOne,
    );

    expect(uploadOne).toHaveBeenCalledTimes(3);
    expect(result).toEqual({
      success: true,
      uploaded: 2,
      failed: [{ name: "b.pdf", error: "storage_failed" }],
    });
  });

  it("ist erfolglos, wenn nichts hochgeladen wurde", async () => {
    const result = await uploadFilesSequentially([file("a.pdf")], async () => ({
      success: false,
      error: "access_denied",
    }));
    expect(result).toEqual({
      success: false,
      uploaded: 0,
      failed: [{ name: "a.pdf", error: "access_denied" }],
    });
  });
});
