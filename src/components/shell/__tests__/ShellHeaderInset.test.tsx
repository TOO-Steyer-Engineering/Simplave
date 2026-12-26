/** @vitest-environment jsdom */

import React from "react";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  ShellHeaderInset,
  ShellHeaderInsetProvider,
  useShellHeaderInsetRender,
} from "../ShellHeaderInset";

function HeaderSlot() {
  const inset = useShellHeaderInsetRender();
  return <div data-testid="header">{inset}</div>;
}

describe("ShellHeaderInset", () => {
  it("merges multiple insets by order instead of overwriting", () => {
    render(
      <ShellHeaderInsetProvider>
        <HeaderSlot />
        <ShellHeaderInset order={1}>
          <span data-testid="watchlist">Watchlist</span>
        </ShellHeaderInset>
        <ShellHeaderInset order={0}>
          <span data-testid="title">Finanzübersicht</span>
        </ShellHeaderInset>
      </ShellHeaderInsetProvider>,
    );

    expect(screen.getByTestId("title")).toBeTruthy();
    expect(screen.getByTestId("watchlist")).toBeTruthy();
    expect(screen.getByTestId("title").compareDocumentPosition(screen.getByTestId("watchlist"))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it("packt Tab-Chrome (order ≤ −15) in einen gemeinsamen Track", () => {
    render(
      <ShellHeaderInsetProvider>
        <HeaderSlot />
        <ShellHeaderInset order={-40}>
          <button type="button" data-testid="create">
            Erstellen
          </button>
        </ShellHeaderInset>
        <ShellHeaderInset order={-20}>
          <div role="tablist" data-testid="tabs">
            Tabs
          </div>
        </ShellHeaderInset>
        <ShellHeaderInset order={0}>
          <span data-testid="title">Titel</span>
        </ShellHeaderInset>
      </ShellHeaderInsetProvider>,
    );

    const header = screen.getByTestId("header");
    const chrome = header.querySelector("[data-shell-tab-chrome]");
    expect(chrome).not.toBeNull();
    expect(within(chrome as HTMLElement).getByTestId("create")).toBeTruthy();
    expect(within(chrome as HTMLElement).getByTestId("tabs")).toBeTruthy();
    expect(chrome!.contains(screen.getByTestId("title"))).toBe(false);
    expect(chrome!.className).toMatch(/\bmin-w-0\b/);
    expect(chrome!.className).toMatch(/\bflex-1\b/);
    expect(chrome!.className).not.toMatch(/(?:^|\s)w-full(?:\s|$)/);
    expect(chrome!.className).toMatch(/overflow-x-hidden/);
    expect(chrome!.className).not.toMatch(/\bshrink-0\b/);
    expect(chrome!.className).not.toMatch(/(?:^|\s)overflow-x-auto(?:\s|$)/);
  });

  it("hält Tab-Chrome und Tabellen-Optionen in einer Zeile, Optionen rechts nebeneinander", () => {
    render(
      <ShellHeaderInsetProvider>
        <HeaderSlot />
        <ShellHeaderInset order={-20}>
          <div role="tablist" data-testid="tabs">
            Tabs
          </div>
        </ShellHeaderInset>
        <ShellHeaderInset order={0}>
          <div data-testid="table-options">
            <button type="button">Spalten</button>
            <button type="button">Filter</button>
          </div>
        </ShellHeaderInset>
      </ShellHeaderInsetProvider>,
    );

    const header = screen.getByTestId("header");
    const row = header.querySelector("[data-shell-subheader-row]");
    const chrome = header.querySelector("[data-shell-tab-chrome]");
    const actions = header.querySelector("[data-shell-subheader-actions]");
    expect(row).not.toBeNull();
    expect(actions).not.toBeNull();
    expect(row!.className).toMatch(/\bflex-nowrap\b/);
    expect(chrome!.className).toMatch(/\bflex-1\b/);
    expect(chrome!.className).toMatch(/\bmax-h-7\b/);
    expect(chrome!.className).not.toMatch(/(?:^|\s)w-full(?:\s|$)/);
    expect(actions!.className).toMatch(/\bflex-nowrap\b/);
    expect(actions!.className).toMatch(/\bshrink-0\b/);
    expect(actions!.contains(screen.getByTestId("table-options"))).toBe(true);
    expect(chrome!.contains(screen.getByTestId("table-options"))).toBe(false);
  });
});
