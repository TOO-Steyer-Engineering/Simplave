/** @vitest-environment jsdom */

import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import type {
  SupportAttachmentRow,
  SupportMessageRow,
  SupportTicketRow,
} from "@/lib/support/support-ticket-types";
import { SupportTicketThread } from "../SupportTicketThread";

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

vi.mock("@/app/(main)/support/tickets/actions", () => ({
  fetchTicketDetailAction: vi.fn(),
  postTicketMessageAction: vi.fn(),
  syncTicketAction: vi.fn(),
}));

vi.mock("@/lib/office/load-document", () => ({
  loadOfficeDocumentBytes: () => new Promise(() => {}),
}));

const ticket: SupportTicketRow = {
  id: "t-1",
  tenant_id: "tenant-1",
  hub_ticket_id: null,
  created_by: "user-1",
  type: "bug",
  module: "other",
  subject: "Screenshot",
  status: "open",
  diagnostics_json: {},
  sync_status: "synced",
  sync_error: null,
  last_synced_at: null,
  created_at: "2026-09-07T00:00:00.000Z",
  updated_at: "2026-09-07T00:00:00.000Z",
};

function attachment(overrides: Partial<SupportAttachmentRow>): SupportAttachmentRow {
  return {
    id: "att-1",
    message_id: "m-1",
    filename: "screenshot.png",
    mime_type: "image/png",
    size_bytes: 1200,
    storage_bucket: "support",
    storage_path: "a/b",
    hub_storage_ref: null,
    ...overrides,
  };
}

function message(attachments: SupportAttachmentRow[]): SupportMessageRow & {
  attachments: SupportAttachmentRow[];
} {
  return {
    id: "m-1",
    ticket_id: "t-1",
    hub_message_id: null,
    author_type: "customer",
    author_user_id: "user-1",
    body: "Siehe Screenshot",
    created_at: "2026-09-07T00:00:00.000Z",
    attachments,
  };
}

function renderThread(attachments: SupportAttachmentRow[]) {
  return render(
    <I18nProvider locale="de" messages={de}>
      <SupportTicketThread ticket={ticket} initialMessages={[message(attachments)]} />
    </I18nProvider>,
  );
}

describe("SupportTicketThread attachments", () => {
  it("öffnet ein Bild als Popup im Chat statt Text & Tabellen", () => {
    renderThread([attachment({})]);

    expect(screen.queryByRole("link", { name: "screenshot.png" })).toBeNull();
    const open = screen.getByRole("button", { name: "screenshot.png" });
    expect(open.getAttribute("href")).toBeNull();

    fireEvent.click(open);

    const dialog = screen.getByRole("dialog");
    expect(dialog).toBeTruthy();
    expect(dialog.textContent).toContain("screenshot.png");
    expect(screen.queryByRole("link", { name: /Text & Tabellen|Office/i })).toBeNull();
    expect(screen.getByRole("button", { name: de.files.preview.openDownload })).toBeTruthy();
    expect(screen.queryByRole("link", { name: de.mail.openInOffice })).toBeNull();
  });

  it("lädt unbekannte Dateien herunter statt ins Office zu gehen", () => {
    renderThread([
      attachment({
        id: "att-zip",
        filename: "dump.zip",
        mime_type: "application/zip",
      }),
    ]);

    const link = screen.getByRole("link", { name: "dump.zip" });
    expect(link.getAttribute("href")).toBe("/api/support/tickets/attachments/att-zip/download");
    expect(link.getAttribute("href")).not.toContain("/dashboard/office");
  });
});
