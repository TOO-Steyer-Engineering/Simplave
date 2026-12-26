/** @vitest-environment jsdom */

import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SwipeRevealRow } from "@/components/ui/swipe-reveal-row";

describe("SwipeRevealRow", () => {
  it("rastet nach einem Wisch nach links auf die rechte Aktion ein", () => {
    const { container } = render(
      <SwipeRevealRow
        left={<span>Ok</span>}
        right={<span>Weg</span>}
      >
        <div>Zeile</div>
      </SwipeRevealRow>,
    );

    const surface = container.querySelector("[data-swipe-reveal] > div:last-child") as HTMLDivElement;
    fireEvent.pointerDown(surface, { clientX: 120, pointerId: 1 });
    fireEvent.pointerMove(surface, { clientX: 40, pointerId: 1 });
    fireEvent.pointerUp(surface, { pointerId: 1 });
    expect(surface.style.transform).toBe("translateX(-96px)");
  });
});
