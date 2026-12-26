/** @vitest-environment jsdom */
import React from "react";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import { MailAttachmentPreviewDialog } from "../MailAttachmentPreviewDialog";
import type { MailAttachment } from "@/lib/mail/types";

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

vi.mock("@/components/office/OfficeDocumentSurface", () => ({
  OfficeDocumentSurface: ({ fileName }: { fileName: string }) => (
    <div>office-surface:{fileName}</div>
  ),
}));

const attachment: MailAttachment = {
  id: "att-1",
  filename: "angebot.xlsx",
  content_type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  size_bytes: 1200,
  is_inline: false,
  download_status: "stored",
};

function renderDialog() {
  return render(
    <I18nProvider locale="de" messages={de}>
      <MailAttachmentPreviewDialog attachment={attachment} returnTo="/mail" onClose={vi.fn()} />
    </I18nProvider>,
  );
}

describe("MailAttachmentPreviewDialog", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("legt Zoom als Plus/Minus-Icons in den Dialog-Kopf", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(new Uint8Array([0x50, 0x4b]).buffer, {
          status: 200,
          headers: {
            "content-type":
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          },
        }),
      ),
    );

    renderDialog();

    const zoomOut = screen.getByRole("button", { name: de.office.zoomOut });
    const zoomIn = screen.getByRole("button", { name: de.office.zoomIn });
    expect(zoomOut.textContent).not.toMatch(/Verkleinern/);
    expect(zoomIn.textContent).not.toMatch(/Vergrößern/);
    expect(screen.getByRole("button", { name: de.common.dialogExpandFullscreen })).toBeTruthy();
  });

  it("hat Download und Schliessen, keinen Office-Workspace-Link", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(new Uint8Array([0x50, 0x4b]).buffer, {
          status: 200,
          headers: {
            "content-type":
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          },
        }),
      ),
    );

    renderDialog();

    expect(screen.getByRole("button", { name: de.files.preview.openDownload })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: de.common.close }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("link", { name: de.mail.openInOffice })).toBeNull();
  });
});
