/** @vitest-environment jsdom */

import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";

import type { MailAccount } from "@/lib/mail/types";

vi.mock("@/i18n/I18nProvider", () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: "de",
  }),
}));

import { MailCleanupPanel } from "../MailCleanupPanel";

function account(overrides: Partial<MailAccount> = {}): MailAccount {
  return {
    id: "acc-1",
    kind: "personal",
    provider: "microsoft365_graph",
    display_name: "Max",
    email_address: "max@example.com",
    sync_enabled: true,
    sync_mode: "push",
    status: "active",
    last_error: null,
    last_sync_at: null,
    ...overrides,
  };
}

function folder(overrides: Record<string, unknown> = {}) {
  return {
    id: "folder-inbox",
    account_id: "acc-1",
    parent_id: null,
    role: "inbox",
    name: "Posteingang",
    unread_count: 0,
    total_count: 0,
    is_selectable: true,
    ...overrides,
  };
}

const inboxFolder = folder();
const nestedFolders = [
  inboxFolder,
  folder({
    id: "folder-child",
    parent_id: "folder-inbox",
    role: "custom",
    name: "ApaThai",
  }),
];

const runningRun = {
  id: "run-stuck",
  status: "running",
  processed_count: 0,
  auto_applied_count: 0,
  pending_review_count: 0,
  failed_count: 0,
  total_count: 213,
};

describe("MailCleanupPanel", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init?: RequestInit) => {
        if (url === "/api/mail/folders") {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ folders: [inboxFolder] }),
          });
        }
        if (url === "/api/ai/mail/file-bulk?accountId=acc-1" && (!init || !init.method || init.method === "GET")) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ run: null, suggestions: [] }),
          });
        }
        return Promise.reject(new Error(`unexpected fetch: ${url}`));
      }),
    );
  });

  it("renders title and disables start without selected folders", async () => {
    render(<MailCleanupPanel accounts={[account()]} />);

    expect(screen.getByText("mail.settings.cleanupTitle")).toBeTruthy();

    const start = screen.getByRole("button", { name: "mail.settings.cleanupStart" });
    expect(start).toHaveProperty("disabled", true);
    expect(document.getElementById("cleanup")).toBeTruthy();
  });

  it("nimmt einen aktiven Lauf vom Konto auf und zeigt Abbrechen", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (url === "/api/mail/folders") {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ folders: [inboxFolder] }),
          });
        }
        if (url === "/api/ai/mail/file-bulk?accountId=acc-1") {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ run: runningRun, suggestions: [] }),
          });
        }
        if (url === "/api/ai/mail/file-bulk/run-stuck") {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ run: runningRun, suggestions: [] }),
          });
        }
        return Promise.reject(new Error(`unexpected fetch: ${url}`));
      }),
    );

    render(<MailCleanupPanel accounts={[account()]} />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "mail.settings.cleanupCancel" })).toBeTruthy();
    });
  });

  it("zeigt Queue-Fehler aus dem Poll statt still bei 0/n zu bleiben", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (url === "/api/mail/folders") {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ folders: [inboxFolder] }),
          });
        }
        if (url === "/api/ai/mail/file-bulk?accountId=acc-1") {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ run: runningRun, suggestions: [] }),
          });
        }
        if (url === "/api/ai/mail/file-bulk/run-stuck") {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                run: runningRun,
                suggestions: [],
                jobLastError: "file suggest unauthorized (401)",
              }),
          });
        }
        return Promise.reject(new Error(`unexpected fetch: ${url}`));
      }),
    );

    render(<MailCleanupPanel accounts={[account()]} />);

    await waitFor(() => {
      expect(screen.getByText("file suggest unauthorized (401)")).toBeTruthy();
    });
  });

  it("setzt bei 409 mit runId den bestehenden Lauf fort statt nur Fehler", async () => {
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (url === "/api/mail/folders") {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ folders: [inboxFolder] }),
        });
      }
      if (url === "/api/ai/mail/file-bulk?accountId=acc-1" && (!init || init.method === "GET" || !init.method)) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ run: null, suggestions: [] }),
        });
      }
      if (url === "/api/ai/mail/file-bulk" && init?.method === "POST") {
        return Promise.resolve({
          ok: false,
          status: 409,
          json: () => Promise.resolve({ error: "run_active", runId: "run-stuck" }),
        });
      }
      if (url === "/api/ai/mail/file-bulk/run-stuck") {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ run: runningRun, suggestions: [] }),
        });
      }
      return Promise.reject(new Error(`unexpected fetch: ${url}`));
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<MailCleanupPanel accounts={[account()]} />);

    const checkbox = await screen.findByRole("checkbox");
    fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole("button", { name: "mail.settings.cleanupStart" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "mail.settings.cleanupCancel" })).toBeTruthy();
    });
    expect(screen.queryByText("run_active")).toBeNull();
  });

  it("zeigt Unterordner linksbuendig und blendet sie beim Zuklappen aus", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (url === "/api/mail/folders") {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ folders: nestedFolders }),
          });
        }
        if (url === "/api/ai/mail/file-bulk?accountId=acc-1") {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ run: null, suggestions: [] }),
          });
        }
        return Promise.reject(new Error(`unexpected fetch: ${url}`));
      }),
    );

    render(<MailCleanupPanel accounts={[account()]} />);

    const child = await screen.findByRole("checkbox", { name: "ApaThai" });
    const row = child.closest("li")?.querySelector(":scope > div");
    const rowClasses = row?.className.split(/\s+/) ?? [];
    const labelClasses = child.closest("label")?.className.split(/\s+/) ?? [];
    expect(rowClasses).toContain("w-fit");
    expect(rowClasses).not.toContain("w-full");
    expect(labelClasses).not.toContain("flex-1");

    const collapse = screen.getByRole("button", { name: "mail.settings.cleanupCollapseFolder" });
    fireEvent.click(collapse);

    expect(screen.queryByRole("checkbox", { name: "ApaThai" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "mail.settings.cleanupExpandFolder" }));
    expect(screen.getByRole("checkbox", { name: "ApaThai" })).toBeTruthy();
  });
});
