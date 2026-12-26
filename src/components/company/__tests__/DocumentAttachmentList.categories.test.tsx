/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DocumentAttachmentList } from "@/components/company/DocumentAttachmentList";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

vi.mock("@/lib/regional/RegionalFormattersContext", () => ({
  useRegionalFormatters: () => ({ date: (value: string) => value }),
}));

describe("DocumentAttachmentList categories", () => {
  it("zeigt deutsche Kategorie-Namen statt der englischen Codes", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <DocumentAttachmentList
          items={[]}
          allowedCategories={["receipt_scan", "supporting_evidence"]}
          actions={{
            documentType: "tenant_task",
            documentId: "t1",
            documentStatus: "open",
            allowedActions: ["upload"],
            onUpload: async () => ({ success: true }),
          }}
        />
      </I18nProvider>,
    );

    expect(screen.getByText("Belegscan")).toBeTruthy();
    expect(screen.getByText("Nachweis")).toBeTruthy();
    expect(screen.queryByText("Receipt Scan")).toBeNull();
    expect(screen.queryByText("receipt_scan")).toBeNull();
    expect(screen.queryByText("supporting_evidence")).toBeNull();
  });

  it("lädt ohne onUploadMany drei Dateien nacheinander über onUpload", async () => {
    const onUpload = vi.fn(async () => ({ success: true }));
    render(
      <I18nProvider locale="de" messages={de}>
        <DocumentAttachmentList
          items={[]}
          allowedCategories={["receipt_scan", "supporting_evidence"]}
          actions={{
            documentType: "tenant_task",
            documentId: "t1",
            documentStatus: "open",
            allowedActions: ["upload"],
            onUpload,
          }}
        />
      </I18nProvider>,
    );

    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    expect(input.multiple).toBe(true);
    fireEvent.change(input, {
      target: {
        files: [
          new File(["a"], "a.pdf", { type: "application/pdf" }),
          new File(["b"], "b.pdf", { type: "application/pdf" }),
          new File(["c"], "c.pdf", { type: "application/pdf" }),
        ],
      },
    });

    await vi.waitFor(() => {
      expect(onUpload).toHaveBeenCalledTimes(3);
    });
  });
});
