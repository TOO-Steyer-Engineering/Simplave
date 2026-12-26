/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AppContextMenuSurface } from "@/components/ui/app-context-menu-surface";
import { SwipeOpensMenuHost } from "@/hooks/use-swipe-opens-menu";

describe("AppContextMenuSurface", () => {
  it("renders the element unchanged when no actions are provided", () => {
    render(
      <AppContextMenuSurface render={<div data-testid="card" />}>
        Karte
      </AppContextMenuSurface>,
    );

    expect(screen.getByTestId("card").textContent).toBe("Karte");
  });

  it("keeps render children when no actions and no surface children are passed", () => {
    render(
      <AppContextMenuSurface
        actions={[]}
        render={
          <button type="button" aria-label="Projekte">
            Projekte
          </button>
        }
      />,
    );

    expect(screen.getByRole("button", { name: "Projekte" }).textContent).toBe("Projekte");
  });

  it("renders the element unchanged when every action is hidden", () => {
    render(
      <AppContextMenuSurface
        actions={[{ id: "edit", label: "Bearbeiten", hidden: true }]}
        render={<div data-testid="card" />}
      >
        Karte
      </AppContextMenuSurface>,
    );

    fireEvent.contextMenu(screen.getByTestId("card"));

    expect(screen.queryByRole("menuitem")).toBeNull();
  });

  it("shows actions on right click and calls onSelect", () => {
    const onOpen = vi.fn();

    render(
      <AppContextMenuSurface
        actions={[{ id: "open", label: "Öffnen", onSelect: onOpen }]}
        render={<div data-testid="card" />}
      >
        Karte
      </AppContextMenuSurface>,
    );

    fireEvent.contextMenu(screen.getByTestId("card"));
    fireEvent.click(screen.getByRole("menuitem", { name: "Öffnen" }));

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("renders nested submenu actions", () => {
    const onChild = vi.fn();

    render(
      <AppContextMenuSurface
        actions={[
          {
            id: "status",
            label: "Status",
            children: [{ id: "done", label: "Erledigt", onSelect: onChild }],
          },
        ]}
        render={<div data-testid="card" />}
      >
        Karte
      </AppContextMenuSurface>,
    );

    fireEvent.contextMenu(screen.getByTestId("card"));
    fireEvent.click(screen.getByRole("menuitem", { name: "Status" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Erledigt" }));

    expect(onChild).toHaveBeenCalledTimes(1);
  });

  it("renders a checked action as a checkbox item", () => {
    render(
      <AppContextMenuSurface
        actions={[{ id: "open-status", label: "Offen", checked: true, disabled: true }]}
        render={<div data-testid="card" />}
      >
        Karte
      </AppContextMenuSurface>,
    );

    fireEvent.contextMenu(screen.getByTestId("card"));

    expect(screen.getByRole("menuitemcheckbox", { name: "Offen" })).toBeTruthy();
  });

  it("meldet einen horizontalen Wisch an den Host", () => {
    const onSwipeOpen = vi.fn();
    const opened = { current: false };

    render(
      <SwipeOpensMenuHost enabled openedRef={opened} onSwipeOpen={onSwipeOpen}>
        <div data-slot="context-menu-trigger" data-testid="card">
          Karte
        </div>
      </SwipeOpensMenuHost>,
    );

    const host = screen.getByTestId("card").parentElement as HTMLElement;
    fireEvent.pointerDown(host, { clientX: 200, clientY: 40, pointerId: 1 });
    fireEvent.pointerMove(host, { clientX: 130, clientY: 42, pointerId: 1 });
    fireEvent.pointerUp(host, { clientX: 130, clientY: 42, pointerId: 1 });

    expect(onSwipeOpen).toHaveBeenCalledTimes(1);
    expect(onSwipeOpen.mock.calls[0][3]).toBe("right");
    expect(opened.current).toBe(true);
  });

  it("verschiebt die Zeile während des Wischs mit dem Finger", () => {
    const opened = { current: false };

    render(
      <SwipeOpensMenuHost enabled openedRef={opened} onSwipeOpen={vi.fn()}>
        <div data-slot="context-menu-trigger" data-testid="card">
          Karte
        </div>
      </SwipeOpensMenuHost>,
    );

    const card = screen.getByTestId("card");
    const host = card.closest("[data-swipe-opens-menu-host]") as HTMLElement;
    fireEvent.pointerDown(host, { clientX: 200, clientY: 40, pointerId: 1 });
    fireEvent.pointerMove(host, { clientX: 140, clientY: 42, pointerId: 1 });

    const surface = host.querySelector("[data-swipe-surface]") as HTMLElement;
    expect(surface.style.transform).toBe("translateX(-60px)");
  });

  it("legt keinen Extra-Hintergrund und keine Drei-Punkte-Icons hinter die Zeile", () => {
    const { container } = render(
      <SwipeOpensMenuHost enabled openedRef={{ current: false }} onSwipeOpen={vi.fn()}>
        <div data-slot="context-menu-trigger" data-testid="card">
          Karte
        </div>
      </SwipeOpensMenuHost>,
    );

    const host = container.querySelector("[data-swipe-opens-menu-host]") as HTMLElement;
    expect(host.querySelectorAll("[aria-hidden]")).toHaveLength(0);
    expect(host.querySelectorAll("svg")).toHaveLength(0);
    expect(host.className).not.toMatch(/bg-muted/);
    const surface = host.querySelector("[data-swipe-surface]") as HTMLElement;
    expect(surface.className).not.toMatch(/shell-card-bg|bg-muted/);
  });

  it("meldet Rechtswisch als Menü links", () => {
    const onSwipeOpen = vi.fn();
    const opened = { current: false };

    render(
      <SwipeOpensMenuHost enabled openedRef={opened} onSwipeOpen={onSwipeOpen}>
        <div data-slot="context-menu-trigger" data-testid="card">
          Karte
        </div>
      </SwipeOpensMenuHost>,
    );

    const host = screen.getByTestId("card").closest("[data-swipe-opens-menu-host]") as HTMLElement;
    fireEvent.pointerDown(host, { clientX: 80, clientY: 40, pointerId: 1 });
    fireEvent.pointerMove(host, { clientX: 160, clientY: 42, pointerId: 1 });
    fireEvent.pointerUp(host, { clientX: 160, clientY: 42, pointerId: 1 });

    expect(onSwipeOpen).toHaveBeenCalledTimes(1);
    expect(onSwipeOpen.mock.calls[0][3]).toBe("left");
  });

  it("unterbindet Textmarkierung und öffnet das Menü per Wisch", () => {
    const onOpen = vi.fn();

    render(
      <AppContextMenuSurface
        swipeOpensMenu
        actions={[{ id: "open", label: "Öffnen", onSelect: onOpen }]}
        render={<div data-testid="card" />}
      >
        Karte
      </AppContextMenuSurface>,
    );

    const card = screen.getByTestId("card");
    expect(card.getAttribute("data-swipe-opens-menu")).toBe("true");
    expect(card.className).toMatch(/select-none/);
    expect(card.className).toMatch(/touch-pan-y/);
    expect(card.style.webkitUserSelect || card.style.userSelect).toMatch(/none/);

    const host = card.parentElement as HTMLElement;
    fireEvent.pointerDown(host, { clientX: 200, clientY: 40, pointerId: 1 });
    fireEvent.pointerMove(host, { clientX: 130, clientY: 42, pointerId: 1 });
    fireEvent.pointerUp(host, { clientX: 130, clientY: 42, pointerId: 1 });

    fireEvent.click(screen.getByRole("menuitem", { name: "Öffnen" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("öffnet das Menü nach Linkswisch auf der rechten Seite", () => {
    render(
      <AppContextMenuSurface
        swipeOpensMenu
        actions={[{ id: "open", label: "Öffnen", onSelect: vi.fn() }]}
        render={<div data-testid="card" />}
      >
        Karte
      </AppContextMenuSurface>,
    );

    const card = screen.getByTestId("card");
    const host = card.closest("[data-swipe-opens-menu-host]") as HTMLElement;
    fireEvent.pointerDown(host, { clientX: 200, clientY: 40, pointerId: 1 });
    fireEvent.pointerMove(host, { clientX: 130, clientY: 42, pointerId: 1 });
    fireEvent.pointerUp(host, { clientX: 130, clientY: 42, pointerId: 1 });

    const menu = document.querySelector("[data-slot=context-menu-content]");
    expect(menu?.getAttribute("data-side")).toBe("left");
  });

  it("öffnet das Menü nach Rechtswisch auf der linken Seite", () => {
    render(
      <AppContextMenuSurface
        swipeOpensMenu
        actions={[{ id: "open", label: "Öffnen", onSelect: vi.fn() }]}
        render={<div data-testid="card" />}
      >
        Karte
      </AppContextMenuSurface>,
    );

    const card = screen.getByTestId("card");
    const host = card.closest("[data-swipe-opens-menu-host]") as HTMLElement;
    fireEvent.pointerDown(host, { clientX: 80, clientY: 40, pointerId: 1 });
    fireEvent.pointerMove(host, { clientX: 160, clientY: 42, pointerId: 1 });
    fireEvent.pointerUp(host, { clientX: 160, clientY: 42, pointerId: 1 });

    const menu = document.querySelector("[data-slot=context-menu-content]");
    expect(menu?.getAttribute("data-side")).toBe("right");
  });

  it("öffnet mit swipeOpensMenu weiterhin per Long-Press", () => {
    render(
      <AppContextMenuSurface
        swipeOpensMenu
        actions={[{ id: "open", label: "Öffnen", onSelect: vi.fn() }]}
        render={<div data-testid="card" />}
      >
        Karte
      </AppContextMenuSurface>,
    );

    fireEvent.contextMenu(screen.getByTestId("card"));
    expect(screen.getByRole("menuitem", { name: "Öffnen" })).toBeTruthy();
  });

  it("lässt einen Mausklick die Zeile öffnen", () => {
    const onClick = vi.fn();
    render(
      <AppContextMenuSurface
        swipeOpensMenu
        actions={[{ id: "open", label: "Öffnen", onSelect: vi.fn() }]}
        render={<button type="button" data-testid="row" onClick={onClick} />}
      >
        Zeile
      </AppContextMenuSurface>,
    );

    const row = screen.getByTestId("row");
    const host = row.closest("[data-swipe-opens-menu-host]") as HTMLElement;
    const capture = vi.fn();
    host.setPointerCapture = capture;
    fireEvent.pointerDown(row, { clientX: 40, clientY: 20, pointerId: 1, pointerType: "mouse" });
    fireEvent.pointerMove(row, { clientX: 52, clientY: 22, pointerId: 1, pointerType: "mouse" });
    fireEvent.pointerUp(row, { clientX: 52, clientY: 22, pointerId: 1, pointerType: "mouse" });
    fireEvent.click(row);

    expect(capture).not.toHaveBeenCalled();
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menuitem")).toBeNull();
  });

  it("öffnet das Menü nicht bei vertikalem Scrollen", () => {
    render(
      <AppContextMenuSurface
        swipeOpensMenu
        actions={[{ id: "open", label: "Öffnen", onSelect: vi.fn() }]}
        render={<div data-testid="card" />}
      >
        Karte
      </AppContextMenuSurface>,
    );

    const card = screen.getByTestId("card");
    const host = card.parentElement as HTMLElement;
    fireEvent.pointerDown(host, { clientX: 200, clientY: 40, pointerId: 1, pointerType: "touch" });
    fireEvent.pointerMove(host, { clientX: 196, clientY: 140, pointerId: 1, pointerType: "touch" });
    fireEvent.pointerUp(host, { clientX: 196, clientY: 140, pointerId: 1, pointerType: "touch" });

    expect(screen.queryByRole("menuitem")).toBeNull();
  });
});

