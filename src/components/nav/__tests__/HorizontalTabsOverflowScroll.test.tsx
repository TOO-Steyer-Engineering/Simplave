/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CONTEXT_TABS_SCROLL_SLOT } from "@/components/nav/ContextTabs";
import { HorizontalTabsOverflowScroll } from "@/components/nav/HorizontalTabsOverflowScroll";

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

class ResizeObserverStub {
  callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal("ResizeObserver", ResizeObserverStub);

function mockWidth(el: HTMLElement, width: number) {
  Object.defineProperty(el, "clientWidth", {
    configurable: true,
    get: () => width,
  });
}

function mockScrollerMetrics(
  el: HTMLElement,
  metrics: { clientWidth: number; scrollWidth: number; scrollLeft?: number },
) {
  mockWidth(el, metrics.clientWidth);
  Object.defineProperty(el, "scrollWidth", {
    configurable: true,
    get: () => metrics.scrollWidth,
  });
  Object.defineProperty(el, "scrollLeft", {
    configurable: true,
    get: () => metrics.scrollLeft ?? 0,
    set: (value: number) => {
      metrics.scrollLeft = value;
    },
  });
  el.scrollBy = vi.fn(({ left }: ScrollToOptions) => {
    metrics.scrollLeft = (metrics.scrollLeft ?? 0) + Number(left ?? 0);
    el.dispatchEvent(new Event("scroll"));
  }) as typeof el.scrollBy;
}

describe("HorizontalTabsOverflowScroll", () => {
  it("wrappt Kinder im unsichtbaren Scroll-Slot", () => {
    const { container } = render(
      <HorizontalTabsOverflowScroll>
        <div role="tablist">tabs</div>
      </HorizontalTabsOverflowScroll>,
    );
    const scroll = container.querySelector(
      `[data-slot="${CONTEXT_TABS_SCROLL_SLOT}"]`,
    );
    expect(scroll).not.toBeNull();
    expect(scroll?.className).toContain("overflow-x-auto");
    expect(scroll?.querySelector('[role="tablist"]')).not.toBeNull();
  });

  it("zeigt keine Scroll-Pfeile, wenn die Tabs in die Track-Breite passen", () => {
    const { container } = render(
      <HorizontalTabsOverflowScroll>
        <div role="tablist">tabs</div>
      </HorizontalTabsOverflowScroll>,
    );
    const root = container.firstElementChild as HTMLElement;
    const scroll = container.querySelector(
      `[data-slot="${CONTEXT_TABS_SCROLL_SLOT}"]`,
    ) as HTMLElement;
    mockWidth(root, 400);
    mockScrollerMetrics(scroll, {
      clientWidth: 400,
      scrollWidth: 400,
      scrollLeft: 0,
    });
    fireEvent.scroll(scroll);

    expect(
      screen.queryByRole("button", { name: "common.scrollLeft" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "common.scrollRight" }),
    ).toBeNull();
  });

  it("zeigt keine Pfeile, wenn Inhalt in die volle Track-Breite passt (kein Henne-Ei)", () => {
    const { container } = render(
      <HorizontalTabsOverflowScroll>
        <div role="tablist">tabs</div>
      </HorizontalTabsOverflowScroll>,
    );
    const root = container.firstElementChild as HTMLElement;
    const scroll = container.querySelector(
      `[data-slot="${CONTEXT_TABS_SCROLL_SLOT}"]`,
    ) as HTMLElement;
    // Track würde reichen; Scroller wirkt enger (als ob Pfeile schon Platz fräßen).
    mockWidth(root, 400);
    mockScrollerMetrics(scroll, {
      clientWidth: 344,
      scrollWidth: 380,
      scrollLeft: 0,
    });
    fireEvent.scroll(scroll);

    expect(
      screen.queryByRole("button", { name: "common.scrollLeft" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "common.scrollRight" }),
    ).toBeNull();
  });

  it("zeigt beide Pfeile als eigene Buttons neben der Tabbar und scrollt per Klick", () => {
    const { container } = render(
      <HorizontalTabsOverflowScroll>
        <div role="tablist">tabs</div>
      </HorizontalTabsOverflowScroll>,
    );
    const root = container.firstElementChild as HTMLElement;
    const scroll = container.querySelector(
      `[data-slot="${CONTEXT_TABS_SCROLL_SLOT}"]`,
    ) as HTMLElement;
    expect(scroll.className).toContain("min-w-0");
    expect(scroll.className).toContain("flex-1");
    expect(scroll.className).not.toMatch(/(?:^|\s)w-full(?:\s|$)/);

    mockWidth(root, 100);
    const metrics = { clientWidth: 100, scrollWidth: 300, scrollLeft: 0 };
    mockScrollerMetrics(scroll, metrics);
    fireEvent.scroll(scroll);

    const left = screen.getByRole("button", { name: "common.scrollLeft" });
    const right = screen.getByRole("button", { name: "common.scrollRight" });
    expect(left).toBeTruthy();
    expect(right).toBeTruthy();
    expect(left.className).not.toMatch(/\babsolute\b/);
    expect(right.className).not.toMatch(/\babsolute\b/);
    expect(left.className).not.toMatch(/opacity-0/);
    expect(right.className).not.toMatch(/opacity-0/);
    expect(left.hasAttribute("disabled")).toBe(true);
    expect(right.hasAttribute("disabled")).toBe(false);
    expect(left.compareDocumentPosition(scroll) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(scroll.compareDocumentPosition(right) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );

    fireEvent.click(right);
    expect(scroll.scrollBy).toHaveBeenCalled();
    fireEvent.scroll(scroll);
    expect(left.hasAttribute("disabled")).toBe(false);
  });
});
