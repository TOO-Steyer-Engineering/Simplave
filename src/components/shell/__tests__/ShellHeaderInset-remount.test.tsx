/** @vitest-environment jsdom */

import React, { useEffect, useState, type ReactNode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  ShellHeaderInsetProvider,
  useShellHeaderInsetRender,
} from "../ShellHeaderInset";
import { ShellPageTitle } from "../ShellPageTitle";

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

function HeaderSlot() {
  const inset = useShellHeaderInsetRender();
  return <div data-testid="header">{inset}</div>;
}

/** Simuliert AppQueryProvider: erst QueryClientProvider, dann Remount auf Persist-Provider. */
function RemountingProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(true);
  }, []);
  if (!ready) {
    return <div data-testid="phase-a">{children}</div>;
  }
  return (
    <div data-testid="phase-b" key="persist">
      {children}
    </div>
  );
}

describe("ShellHeaderInset remount", () => {
  it("keeps title after parent provider remount", async () => {
    render(
      <ShellHeaderInsetProvider>
        <HeaderSlot />
        <RemountingProvider>
          <ShellPageTitle title="Mitarbeiter" trailing={<button type="button">Neu</button>} />
        </RemountingProvider>
      </ShellHeaderInsetProvider>,
    );

    expect(screen.getByRole("button", { name: "Neu" })).toBeTruthy();

    await waitFor(() => {
      expect(screen.getByTestId("phase-b")).toBeTruthy();
    });

    expect(screen.getByRole("button", { name: "Neu" })).toBeTruthy();
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
  });
});
