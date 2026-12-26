/** @vitest-environment jsdom */

import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import { SupportAttachmentPreviewDialog } from "../SupportAttachmentPreviewDialog";
import type { SupportAttachmentRow } from "@/lib/support/support-ticket-types";

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

const attachment: SupportAttachmentRow = {
  id: "att-1",
  message_id: "m-1",
  filename: "screenshot.png",
  mime_type: "image/png",
  size_bytes: 1200,
  storage_bucket: "support",
  storage_path: "a/b",
  hub_storage_ref: null,
};

describe("SupportAttachmentPreviewDialog", () => {
  it("nutzt inline=1 fuer Vorschau, nicht fuer Download", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <SupportAttachmentPreviewDialog attachment={attachment} onClose={vi.fn()} />
      </I18nProvider>,
    );

    const img = screen.getByRole("img", { name: "screenshot.png" });
    expect(img.getAttribute("src")).toBe(
      "/api/support/tickets/attachments/att-1/download?inline=1",
    );

    const download = screen.getByRole("button", { name: de.files.preview.openDownload });
    expect(download.getAttribute("href")).toBe("/api/support/tickets/attachments/att-1/download");
    expect(download.getAttribute("href")).not.toContain("inline=1");
  });
});
