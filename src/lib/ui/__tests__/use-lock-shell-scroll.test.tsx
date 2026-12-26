/** @vitest-environment jsdom */

import { useRef } from "react";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useLockShellScroll } from "@/lib/ui/use-lock-shell-scroll";

function LockProbe({ enabled }: { enabled: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useLockShellScroll(enabled, ref);
  return <div ref={ref}>fill</div>;
}

describe("useLockShellScroll", () => {
  it("setzt data-browse-lock-scroll am Shell-Scroller", () => {
    const { container, unmount } = render(
      <div data-shell-content-scroll>
        <LockProbe enabled />
      </div>,
    );

    const scroll = container.querySelector("[data-shell-content-scroll]");
    expect(scroll?.getAttribute("data-browse-lock-scroll")).toBe("true");
    unmount();
    expect(scroll?.getAttribute("data-browse-lock-scroll")).toBeNull();
  });

  it("lässt den Shell-Scroller frei, wenn disabled", () => {
    const { container } = render(
      <div data-shell-content-scroll>
        <LockProbe enabled={false} />
      </div>,
    );

    expect(
      container.querySelector("[data-shell-content-scroll]")?.getAttribute("data-browse-lock-scroll"),
    ).toBeNull();
  });
});
