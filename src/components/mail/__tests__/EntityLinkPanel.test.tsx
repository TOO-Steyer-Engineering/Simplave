/** @vitest-environment jsdom */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import { EntityLinkPanel } from "../EntityLinkPanel";

const appToastError = vi.fn();

vi.mock("@/lib/ui/app-toast", () => ({
  appToast: { error: (...args: unknown[]) => appToastError(...args) },
}));

vi.mock("@/lib/database/browser", () => ({
  createClient: () => ({
    schema: () => ({
      rpc: (name: string) => {
        if (name === "search_link_targets_rich") {
          return Promise.resolve({
            data: [{ entity_id: "proj-1", label: "Haus A", number_value: null }],
            error: null,
          });
        }
        return Promise.resolve({ data: [], error: null });
      },
    }),
  }),
}));

describe("EntityLinkPanel", () => {
  beforeEach(() => {
    appToastError.mockClear();
  });

  it("öffnet den Picker mit übersetzten Entitätstypen, nicht mit Rohwerten", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <EntityLinkPanel messageId="m1" links={[]} onChanged={() => undefined} />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: `+ ${de.mail.links.add}` }));

    // Reiter statt Auswahlfeld, seltene Arten unter „Mehr“.
    expect(screen.getByRole("tab", { name: de.mail.entity.customer })).toBeTruthy();
    expect(screen.getByRole("tab", { name: de.mail.entity.project })).toBeTruthy();
    expect(screen.queryByRole("tab", { name: "customer" })).toBeNull();
    expect(screen.getByRole("option", { name: de.mail.entity.supplier })).toBeTruthy();
    expect(document.querySelector('[data-slot="select-trigger"]')).toBeNull();
    expect(document.querySelector('[data-slot="command-input"]')).toBeNull();
    expect(screen.getByRole("searchbox", { name: de.mail.links.searchPlaceholder })).toBeTruthy();
  });

  it("zeigt Toast bei copyWarning nach Projekt-Link", async () => {
    vi.spyOn(global, "fetch").mockImplementation(async (input, init) => {
      if (typeof input === "string" && input.includes("/api/mail/link") && init?.method === "POST") {
        return {
          ok: true,
          json: async () => ({ ok: true, copyWarning: true }),
        } as Response;
      }
      return {
        ok: true,
        json: async () => ({ links: [] }),
      } as Response;
    });

    render(
      <I18nProvider locale="de" messages={de}>
        <EntityLinkPanel messageId="m1" links={[]} onChanged={() => undefined} />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: `+ ${de.mail.links.add}` }));
    fireEvent.click(screen.getByRole("tab", { name: de.mail.entity.project }));

    const resultButton = await screen.findByRole("button", { name: /Haus A/ });
    fireEvent.click(resultButton);

    await waitFor(() => {
      expect(appToastError).toHaveBeenCalledWith(de.mail.copyToProjectFailed);
    });
  });
});
