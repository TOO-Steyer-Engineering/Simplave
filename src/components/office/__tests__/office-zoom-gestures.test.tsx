/** @vitest-environment jsdom */
import React, { useState } from "react";
import { render, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { OfficeZoomGestureLayer } from "../office-zoom-gestures";

function Harness() {
  const [scale, setScale] = useState(1);
  return (
    <OfficeZoomGestureLayer scale={scale} onScale={setScale}>
      <p data-scale={scale.toFixed(2)}>Doc</p>
    </OfficeZoomGestureLayer>
  );
}

describe("OfficeZoomGestureLayer", () => {
  it("zoomed per Trackpad-Pinch (ctrl+wheel) und laesst normales Scrollen", async () => {
    const { container } = render(<Harness />);
    const pane = container.querySelector("[data-office-zoom-gestures]");
    expect(pane).not.toBeNull();

    pane!.dispatchEvent(
      new WheelEvent("wheel", { deltaY: -120, ctrlKey: true, bubbles: true, cancelable: true }),
    );
    await waitFor(() => {
      expect(container.querySelector("[data-scale]")?.getAttribute("data-scale")).not.toBe("1.00");
    });

    const before = container.querySelector("[data-scale]")?.getAttribute("data-scale");
    pane!.dispatchEvent(new WheelEvent("wheel", { deltaY: -120, bubbles: true, cancelable: true }));
    expect(container.querySelector("[data-scale]")?.getAttribute("data-scale")).toBe(before);
  });
});
