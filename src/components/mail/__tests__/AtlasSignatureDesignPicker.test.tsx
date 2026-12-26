/** @vitest-environment jsdom */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { AtlasSignatureDesignPicker } from "../AtlasSignatureDesignPicker";

describe("AtlasSignatureDesignPicker", () => {
  it("zeigt vier Designs und wählt per Klick", async () => {
    const onPick = vi.fn();
    render(
      <I18nProvider locale="de" messages={de}>
        <AtlasSignatureDesignPicker
          placeholders={{ "user.name": "Atlas QA", "company.name": "Mustermann" }}
          personalBlockHtml=""
          selectedId={null}
          onPick={onPick}
        />
      </I18nProvider>,
    );
    expect(screen.getByText(de.settings.mailSignature.atlasTitle)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Klassisch/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: de.settings.mailSignature.atlasRegenerate })).toBeTruthy();
    expect(screen.queryByText("Karte")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Klassisch/i }));
    expect(onPick).toHaveBeenCalledWith("classic", expect.stringContaining("{{user.name}}"));
  });

  it("stapelt Design-Karten mobil in einer Spalte", () => {
    const { container } = render(
      <I18nProvider locale="de" messages={de}>
        <AtlasSignatureDesignPicker
          placeholders={{ "user.name": "Atlas QA", "company.name": "Mustermann" }}
          personalBlockHtml=""
          selectedId={null}
          onPick={vi.fn()}
        />
      </I18nProvider>,
    );
    const grid = container.querySelector(".grid");
    expect(grid?.className).toContain("grid-cols-1");
    expect(grid?.className).toContain("md:grid-cols-2");
    expect(grid?.className).not.toContain("sm:grid-cols-2");
  });

  it("übernimmt neu generierte Atlas-Varianten in die Karten", async () => {
    const onPick = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          variants: [
            { id: "classic", label: "Schmal", html: "<p>{{user.name}}</p>{{personal.block}}" },
            { id: "logo-left", html: "<p>{{company.name}}</p>{{personal.block}}" },
            { id: "compact", html: "<p>{{user.email}}</p>{{personal.block}}" },
            { id: "accent", html: "<p>{{user.phone}}</p>{{personal.block}}" },
          ],
        }),
      }),
    );
    render(
      <I18nProvider locale="de" messages={de}>
        <AtlasSignatureDesignPicker
          placeholders={{ "user.name": "Atlas QA", "company.name": "Mustermann" }}
          personalBlockHtml=""
          selectedId={null}
          onPick={onPick}
        />
      </I18nProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: de.settings.mailSignature.atlasRegenerate }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Schmal/i })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole("button", { name: /Schmal/i }));
    expect(onPick).toHaveBeenCalledWith("classic", expect.stringContaining("{{user.name}}"));
    vi.unstubAllGlobals();
  });
});
