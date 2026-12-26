/** @vitest-environment jsdom */
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/i18n/I18nProvider", () => ({
  useI18n: () => ({ t: (k: string) => k, locale: "de" }),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/lib/database/browser", () => ({
  createClient: () => ({
    schema: () => ({
      rpc: () => Promise.resolve({ data: [], error: null }),
    }),
  }),
}));
vi.mock("@/app/(main)/dashboard/notes/actions", () => ({
  listEntityLinkedItems: vi.fn().mockResolvedValue({
    ok: true,
    folders: [],
    einzelnotizen: [],
    canWrite: true,
  }),
  createFolderLink: vi.fn(),
  createNoteAndLink: vi.fn(),
  createNoteLink: vi.fn(),
  searchFoldersForLink: vi.fn().mockResolvedValue({ ok: true, items: [] }),
  searchNotesForLink: vi.fn().mockResolvedValue({ ok: true, items: [] }),
}));

import { TooltipProvider } from "@/components/ui/tooltip";
import { MessageView } from "../MessageView";

function renderView(ui: React.ReactElement) {
  return render(<TooltipProvider delay={0}>{ui}</TooltipProvider>);
}

const base = {
  tags: [],
  taskContext: null,
  onPatch: vi.fn(),
  onDelete: vi.fn(),
  onCompose: vi.fn(),
  onCreateTag: vi.fn(),
  onDeleteTag: vi.fn(),
  onCreateTask: vi.fn(),
  linksRefreshToken: 0,
};

const listFields = {
  account_id: "acc1",
  folder_id: "fold1",
  thread_id: null,
  direction: "inbound" as const,
  is_draft: false,
  snippet: "Neu",
  is_read: true,
  is_flagged: false,
  is_archived: false,
  has_attachments: true,
  link_status: "unassigned" as const,
  send_status: null,
};

describe("MessageView reading", () => {
  it("klappt den Verlauf zu und zeigt nur nicht-inline Anhänge", async () => {
    vi.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        message: {
          ...listFields,
          id: "m1",
          subject: "Re: X",
          from_name: "Ada",
          from_address: "ada@x.test",
          body_html: "<p>Neu</p><blockquote>Alt</blockquote>",
          body_text: null,
          received_at: "2026-08-28T10:00:00Z",
          sent_at: null,
          categories: [],
          recipients: [],
          attachments: [
            {
              id: "a1",
              filename: "logo.png",
              content_type: "image/png",
              size_bytes: 100,
              is_inline: true,
              download_status: "stored",
            },
            {
              id: "a2",
              filename: "angebot.xlsx",
              content_type:
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
              size_bytes: 2048,
              is_inline: false,
              download_status: "stored",
            },
            {
              id: "a3",
              filename: "warte.pdf",
              content_type: "application/pdf",
              size_bytes: 10,
              is_inline: false,
              download_status: "pending",
            },
          ],
        },
        links: [],
      }),
    } as Response);

    renderView(<MessageView {...base} messageId="m1" />);
    expect(await screen.findByText("Neu")).toBeTruthy();
    expect(screen.queryByText("Alt")).toBeNull();
    expect(screen.getByText("angebot.xlsx")).toBeTruthy();
    expect(screen.queryByText("logo.png")).toBeNull();
    expect(screen.getByRole("button", { name: /angebot\.xlsx/i })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /angebot\.xlsx/i })).toBeNull();
    const body = document.querySelector("[data-mail-html-body]");
    const chip = screen.getByText("angebot.xlsx");
    expect(body).toBeTruthy();
    expect(Boolean(chip.compareDocumentPosition(body!) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
    expect(screen.getByText("warte.pdf").closest("a")?.getAttribute("href")).toBeNull();

    const linkBtn = await screen.findByRole("button", { name: "+ mail.links.add" });
    const notesBtn = await screen.findByRole("button", { name: "+ notes.links.panelTitle" });
    const actions = document.querySelector("[data-mail-link-actions]");
    expect(actions).toBeTruthy();
    expect(actions?.contains(linkBtn)).toBe(true);
    expect(actions?.contains(notesBtn)).toBe(true);
    expect(linkBtn.className).toContain("h-6");
    expect(notesBtn.className).toContain("h-6");
    const attachments = document.querySelector("[data-mail-attachments]");
    expect(attachments).toBeTruthy();
    expect(Boolean(actions!.compareDocumentPosition(attachments!) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(
      true,
    );
    expect(Boolean(attachments!.compareDocumentPosition(body!) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(
      true,
    );
  });

  it("übersetzt den Body und zeigt Toggle Original", async () => {
    vi.spyOn(global, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/mail/messages/")) {
        return {
          ok: true,
          json: async () => ({
            message: {
              ...listFields,
              id: "m1",
              subject: "Re: X",
              from_name: "Ada",
              from_address: "ada@x.test",
              body_html: "<p>Neu</p><blockquote>Alt</blockquote>",
              body_text: null,
              received_at: "2026-08-28T10:00:00Z",
              sent_at: null,
              categories: [],
              recipients: [],
              attachments: [],
            },
            links: [],
          }),
        } as Response;
      }
      if (url.includes("/api/ai/mail/translate") && init?.method === "POST") {
        return {
          ok: true,
          json: async () => ({
            html: "<p>Bonjour</p><blockquote>Alt translated</blockquote>",
          }),
        } as Response;
      }
      return { ok: false, json: async () => ({}) } as Response;
    });

    renderView(<MessageView {...base} messageId="m1" />);
    expect(await screen.findByText("Neu")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "mail.ai.translate" }));

    expect(await screen.findByText("Bonjour")).toBeTruthy();
    expect(screen.getByRole("button", { name: "mail.ai.showOriginal" })).toBeTruthy();

    const body = document.querySelector("[data-mail-html-body]");
    expect(body?.textContent).toContain("Bonjour");
    expect(body?.textContent).not.toContain("Neu");
  });

  it("zeigt einen Fehler, wenn die Uebersetzung fehlschlaegt", async () => {
    vi.spyOn(global, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/mail/messages/")) {
        return {
          ok: true,
          json: async () => ({
            message: {
              ...listFields,
              id: "m1",
              subject: "Re: X",
              from_name: "Ada",
              from_address: "ada@x.test",
              body_html: "<p>Hello</p>",
              body_text: null,
              received_at: "2026-08-28T10:00:00Z",
              sent_at: null,
              categories: [],
              recipients: [],
              attachments: [],
            },
            links: [],
          }),
        } as Response;
      }
      if (url.includes("/api/ai/mail/translate") && init?.method === "POST") {
        return {
          ok: false,
          status: 500,
          json: async () => ({ error: "LLM timeout" }),
        } as Response;
      }
      return { ok: false, json: async () => ({}) } as Response;
    });

    renderView(<MessageView {...base} messageId="m1" />);
    expect(await screen.findByText("Hello")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "mail.ai.translate" }));
    expect(await screen.findByText("mail.ai.timeout")).toBeTruthy();
  });

  it("zeigt den Server-Text wenn die Uebersetzung unlesbar ist", async () => {
    vi.spyOn(global, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/mail/messages/")) {
        return {
          ok: true,
          json: async () => ({
            message: {
              ...listFields,
              id: "m1",
              subject: "Re: X",
              from_name: "Ada",
              from_address: "ada@x.test",
              body_html: "<p>Hello</p>",
              body_text: null,
              received_at: "2026-08-28T10:00:00Z",
              sent_at: null,
              categories: [],
              recipients: [],
              attachments: [],
            },
            links: [],
          }),
        } as Response;
      }
      if (url.includes("/api/ai/mail/translate") && init?.method === "POST") {
        return {
          ok: false,
          status: 422,
          json: async () => ({ error: "Übersetzung fehlgeschlagen (Modell-Antwort unlesbar)." }),
        } as Response;
      }
      return { ok: false, json: async () => ({}) } as Response;
    });

    renderView(<MessageView {...base} messageId="m1" />);
    expect(await screen.findByText("Hello")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "mail.ai.translate" }));
    expect(
      await screen.findByText("Übersetzung fehlgeschlagen (Modell-Antwort unlesbar)."),
    ).toBeTruthy();
  });

  it("zeigt Timeout-Text bei Zusammenfassung 503", async () => {
    vi.spyOn(global, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/mail/messages/")) {
        return {
          ok: true,
          json: async () => ({
            message: {
              ...listFields,
              id: "m1",
              subject: "Re: X",
              from_name: "Ada",
              from_address: "ada@x.test",
              body_html: "<p>Hello</p>",
              body_text: null,
              received_at: "2026-08-28T10:00:00Z",
              sent_at: null,
              categories: [],
              recipients: [],
              attachments: [],
            },
            links: [],
          }),
        } as Response;
      }
      if (url.includes("/api/ai/mail/summarize") && init?.method === "POST") {
        return {
          ok: false,
          status: 503,
          json: async () => ({ error: "LLM timeout" }),
        } as Response;
      }
      return { ok: false, json: async () => ({}) } as Response;
    });

    renderView(<MessageView {...base} messageId="m1" />);
    expect(await screen.findByText("Hello")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "mail.ai.summarize" }));
    expect(await screen.findByText("mail.ai.timeout")).toBeTruthy();
  });

  it("zeigt Uebersetzer-Text bei Translate-503", async () => {
    vi.spyOn(global, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/mail/messages/")) {
        return {
          ok: true,
          json: async () => ({
            message: {
              ...listFields,
              id: "m1",
              subject: "Re: X",
              from_name: "Ada",
              from_address: "ada@x.test",
              body_html: "<p>Hello</p>",
              body_text: null,
              received_at: "2026-08-28T10:00:00Z",
              sent_at: null,
              categories: [],
              recipients: [],
              attachments: [],
            },
            links: [],
          }),
        } as Response;
      }
      if (url.includes("/api/ai/mail/translate") && init?.method === "POST") {
        return {
          ok: false,
          status: 503,
          json: async () => ({ error: "Translate timeout" }),
        } as Response;
      }
      return { ok: false, json: async () => ({}) } as Response;
    });

    renderView(<MessageView {...base} messageId="m1" />);
    expect(await screen.findByText("Hello")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "mail.ai.translate" }));
    expect(await screen.findByText("mail.ai.translateTimeout")).toBeTruthy();
  });

  it("rendert übersetztes HTML bei Nur-Text-Mail", async () => {
    vi.spyOn(global, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/mail/messages/")) {
        return {
          ok: true,
          json: async () => ({
            message: {
              ...listFields,
              id: "m1",
              subject: "Plain",
              from_name: "Ada",
              from_address: "ada@x.test",
              body_html: null,
              body_text: "Hello",
              received_at: "2026-08-28T10:00:00Z",
              sent_at: null,
              categories: [],
              recipients: [],
              attachments: [],
            },
            links: [],
          }),
        } as Response;
      }
      if (url.includes("/api/ai/mail/translate") && init?.method === "POST") {
        return {
          ok: true,
          json: async () => ({ html: "<p>Hallo</p>" }),
        } as Response;
      }
      return { ok: false, json: async () => ({}) } as Response;
    });

    renderView(<MessageView {...base} messageId="m1" />);
    expect(await screen.findByText("Hello")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "mail.ai.translate" }));

    expect(await screen.findByText("Hallo")).toBeTruthy();
    const body = document.querySelector("[data-mail-html-body]");
    expect(body).toBeTruthy();
    expect(body?.textContent).toContain("Hallo");
    expect(document.querySelector("pre")).toBeNull();
  });

  it("haengt Hover-Tooltips an die Icon-Leiste", async () => {
    vi.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        message: {
          ...listFields,
          id: "m1",
          subject: "Re: X",
          from_name: "Ada",
          from_address: "ada@x.test",
          body_html: "<p>Neu</p>",
          body_text: null,
          received_at: "2026-08-28T10:00:00Z",
          sent_at: null,
          categories: [],
          recipients: [],
          attachments: [],
        },
        links: [],
      }),
    } as Response);

    renderView(
      <MessageView
        {...base}
        messageId="m1"
        taskContext={{
          assigneeOptions: [],
          currentUserId: "u1",
          canAssignToOthers: false,
        }}
      />,
    );
    expect(await screen.findByText("Neu")).toBeTruthy();

    const labels = [
      "mail.reply",
      "mail.replyAll",
      "mail.forward",
      "mail.ai.summarize",
      "mail.ai.translate",
      "mail.ai.fileSuggest",
      "mail.task.create",
      "mail.flag",
      "mail.markUnread",
      "mail.deleteAction",
    ];
    for (const name of labels) {
      const button = screen.getByRole("button", { name });
      expect(button.hasAttribute("data-base-ui-tooltip-trigger"), name).toBe(true);
    }
  });
});
