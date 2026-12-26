/** @vitest-environment jsdom */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import { InvoicePdfPreviewButton } from "../InvoicePdfPreviewButton";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));

it("oeffnet den PDF-Dialog statt /dashboard/office", async () => {
  render(
    <I18nProvider locale="de" messages={de}>
      <InvoicePdfPreviewButton
        invoiceId="inv-1"
        fileName="Rechnung-inv-1.pdf"
        label={de.office.open}
      />
    </I18nProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: de.office.open }));
  const dialog = await screen.findByRole("dialog");
  const frame = dialog.querySelector("iframe");
  expect(frame?.getAttribute("src")).toContain("/dashboard/finance/invoices/inv-1/export.pdf");
  expect(screen.queryByRole("link", { name: de.office.open })).toBeNull();
});
