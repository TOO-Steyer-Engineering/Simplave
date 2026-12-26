/**
 * @vitest-environment jsdom
 *
 * Regression: InstallerConfigDialogFooter darf kein setState(children) in
 * useLayoutEffect machen — das erzeugt React #185 (Maximum update depth)
 * beim Öffnen von „Jetzt konfigurieren“.
 */
Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }),
});

import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import {
  InstallerConfigDialog,
  InstallerConfigDialogFooter,
} from "@/components/system/InstallerConfigDialog";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

afterEach(() => {
  cleanup();
});

function FormWithFooter({ label }: { label: string }) {
  const [n, setN] = React.useState(0);
  return (
    <div>
      <p>body-{n}</p>
      <button type="button" onClick={() => setN((v) => v + 1)}>
        bump
      </button>
      <InstallerConfigDialogFooter>
        <button type="button">{label}-{n}</button>
      </InstallerConfigDialogFooter>
    </div>
  );
}

describe("InstallerConfigDialog footer portal", () => {
  it("öffnet ohne Maximum-update-depth und aktualisiert Footer bei Re-Render", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    function Host() {
      const [open, setOpen] = React.useState(false);
      return (
        <I18nProvider locale="de" messages={de}>
          <button type="button" onClick={() => setOpen(true)}>
            open
          </button>
          <InstallerConfigDialog
            open={open}
            onOpenChange={setOpen}
            title="Titel"
            description="Beschreibung"
          >
            <FormWithFooter label="Aktion" />
          </InstallerConfigDialog>
        </I18nProvider>
      );
    }

    render(<Host />);
    fireEvent.click(screen.getByRole("button", { name: "open" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Aktion-0" })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "bump" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Aktion-1" })).toBeTruthy();
    });

    const depthErrors = errorSpy.mock.calls.filter((args) =>
      args.some(
        (a) =>
          typeof a === "string" &&
          (a.includes("Maximum update depth") || a.includes("185")),
      ),
    );
    expect(depthErrors).toHaveLength(0);
    errorSpy.mockRestore();
  });
});
