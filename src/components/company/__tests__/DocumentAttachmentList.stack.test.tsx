/** @vitest-environment jsdom */

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DocumentAttachmentList } from "@/components/company/DocumentAttachmentList";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import type { AttachmentViewModel } from "@/lib/documents/attachment-types";

vi.mock("@/lib/regional/RegionalFormattersContext", () => ({
  useRegionalFormatters: () => ({ date: (value: string) => value }),
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

const PNG: AttachmentViewModel = {
  id: "att-1",
  documentType: "tenant_task",
  documentId: "task-1",
  label: "Screenshot 2026-09-07.png",
  fileName: "Screenshot 2026-09-07.png",
  mimeType: "image/png",
  sizeBytes: 432000,
  bucketName: "finance-documents",
  objectPath: "path/file.png",
  storageProvider: "supabase-storage",
  availabilityStatus: "available",
  previewUrl: null,
  downloadUrl: null,
  uploadedAt: "2026-09-07T12:00:00.000Z",
  uploadedBy: "u1",
  sourceKind: "document_attachment",
  category: "other",
  categoryLabelKey: null,
  requirementCodes: [],
  isRequiredCandidate: false,
  requirementStatusSummary: null,
};

const XLSX: AttachmentViewModel = {
  ...PNG,
  id: "att-xlsx",
  label: "Tabelle.xlsx",
  fileName: "Tabelle.xlsx",
  mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

describe("DocumentAttachmentList stack", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("macht den Dateinamen zum Button und oeffnet den Dialog", async () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <DocumentAttachmentList
          layout="stack"
          items={[PNG]}
          actions={{
            documentType: "tenant_task",
            documentId: "task-1",
            documentStatus: "open",
            allowedActions: ["upload", "remove"],
            onUpload: async () => ({ success: true }),
            onRemove: async () => ({ success: true }),
          }}
        />
      </I18nProvider>,
    );

    const open = screen.getByRole("button", { name: "Screenshot 2026-09-07.png" });
    expect(open.tagName).toBe("BUTTON");
    fireEvent.click(open);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("heading", { name: "Screenshot 2026-09-07.png" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Screenshot 2026-09-07.png" })).toBeNull();
  });

  it("erlaubt Mehrfachauswahl und ruft onUploadMany einmal mit drei Dateien", async () => {
    const onUploadMany = vi.fn(async () => ({ success: true, uploaded: 3, failed: [] }));
    const onUpload = vi.fn(async () => ({ success: true }));
    render(
      <I18nProvider locale="de" messages={de}>
        <DocumentAttachmentList
          layout="stack"
          items={[]}
          actions={{
            documentType: "tenant_task",
            documentId: "task-1",
            documentStatus: "open",
            allowedActions: ["upload"],
            onUpload,
            onUploadMany,
          }}
        />
      </I18nProvider>,
    );

    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    expect(input.multiple).toBe(true);

    const files = [
      new File(["a"], "a.pdf", { type: "application/pdf" }),
      new File(["b"], "b.pdf", { type: "application/pdf" }),
      new File(["c"], "c.pdf", { type: "application/pdf" }),
    ];
    fireEvent.change(input, { target: { files } });

    await vi.waitFor(() => {
      expect(onUploadMany).toHaveBeenCalledTimes(1);
    });
    expect(onUploadMany.mock.calls[0][0].map((file: File) => file.name)).toEqual([
      "a.pdf",
      "b.pdf",
      "c.pdf",
    ]);
    expect(onUpload).not.toHaveBeenCalled();
  });

  it.each([
    ["png", PNG, "Screenshot 2026-09-07.png"],
    ["xlsx", XLSX, "Tabelle.xlsx"],
  ] as const)(
    "nutzt Same-Origin-API fuer Vorschau trotz signed downloadUrl (%s)",
    async (_kind, item, label) => {
      const signed = {
        ...item,
        downloadUrl: "https://example.com/signed",
      };
      const fetchMock = vi.fn(async () =>
        new Response(new Uint8Array([0x50, 0x4b]).buffer, {
          status: 200,
          headers: {
            "content-type":
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          },
        }),
      );
      vi.stubGlobal("fetch", fetchMock);

      render(
        <I18nProvider locale="de" messages={de}>
          <DocumentAttachmentList layout="stack" items={[signed]} />
        </I18nProvider>,
      );

      fireEvent.click(screen.getByRole("button", { name: label }));
      const dialog = await screen.findByRole("dialog");

      if (_kind === "png") {
        const img = dialog.querySelector("img");
        expect(img?.getAttribute("src")).toContain("/api/documents/attachments/");
        expect(img?.getAttribute("src")).toContain("/file");
        expect(img?.getAttribute("src")).not.toContain("example.com");
      } else {
        await waitFor(() => {
          expect(fetchMock).toHaveBeenCalled();
        });
        const previewUrl = String(fetchMock.mock.calls[0]?.[0] ?? "");
        expect(previewUrl).toContain("/api/documents/attachments/");
        expect(previewUrl).toContain("/file");
        expect(previewUrl).not.toContain("example.com");
      }
    },
  );

  it("schliesst die Vorschau mit Escape, Liste bleibt", async () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <DocumentAttachmentList layout="stack" items={[PNG]} />
      </I18nProvider>,
    );

    const open = screen.getByRole("button", { name: "Screenshot 2026-09-07.png" });
    fireEvent.click(open);
    await screen.findByRole("dialog");

    fireEvent.keyDown(document, { key: "Escape" });

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(screen.getByRole("button", { name: "Screenshot 2026-09-07.png" })).toBeTruthy();
  });
});
