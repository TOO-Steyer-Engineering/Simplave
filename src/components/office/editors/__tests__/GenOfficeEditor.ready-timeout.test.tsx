/** @vitest-environment jsdom */
import React from "react";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import { GENOFFICE_READY_TIMEOUT_MS, GenOfficeEditor } from "../GenOfficeEditor";

function renderEditor(onUnavailable: (reason: string) => void) {
  return render(
    <I18nProvider locale="de" messages={de}>
      <GenOfficeEditor
        app="markdown"
        bytes={new TextEncoder().encode("# Hallo").buffer}
        fileName="Protokoll.md"
        onUnavailable={onUnavailable}
      />
    </I18nProvider>,
  );
}

describe("GenOfficeEditor", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("gibt auf, wenn der Markdown-Renderer nicht bereit wird", async () => {
    vi.useFakeTimers();
    const onUnavailable = vi.fn();
    renderEditor(onUnavailable);

    expect(screen.getByText(de.office.loading)).toBeTruthy();
    expect(onUnavailable).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(GENOFFICE_READY_TIMEOUT_MS);

    expect(onUnavailable).toHaveBeenCalledWith("timeout");
  });
});
