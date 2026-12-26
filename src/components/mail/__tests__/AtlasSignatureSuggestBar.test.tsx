/** @vitest-environment jsdom */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { AtlasSignatureSuggestBar } from "../AtlasSignatureSuggestBar";

describe("AtlasSignatureSuggestBar", () => {
  it("schickt Neu generieren ohne Anweisung und Anpassen mit Text", async () => {
    const onVariants = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ variants: [{ id: "classic", html: "<p>{{user.name}}</p>" }] }),
    });
    vi.stubGlobal("fetch", fetchMock);
    render(
      <I18nProvider locale="de" messages={de}>
        <AtlasSignatureSuggestBar
          kind="designs"
          placeholders={{ "user.name": "Atlas" }}
          locale="de"
          onVariants={onVariants}
        />
      </I18nProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: de.settings.mailSignature.atlasRegenerate }));
    await waitFor(() => expect(onVariants).toHaveBeenCalled());
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).instruction).toBeNull();

    fireEvent.change(
      screen.getByPlaceholderText(de.settings.mailSignature.atlasInstructionPlaceholder),
      { target: { value: "mehr Logo" } },
    );
    fireEvent.click(screen.getByRole("button", { name: de.settings.mailSignature.atlasAdjust }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).instruction).toBe("mehr Logo");
    vi.unstubAllGlobals();
  });
});
