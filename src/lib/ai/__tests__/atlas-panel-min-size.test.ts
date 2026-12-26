import { describe, expect, it } from "vitest";

import {
  AI_CHAT_PANEL_MIN_HEIGHT_PX,
  AI_CHAT_PANEL_MIN_WIDTH_PX,
  clampPanelSize,
  clampPanelSizeAtPosition,
} from "@/lib/ai/use-ai-chat-shell-bounds";

const bounds = {
  left: 0,
  top: 41,
  right: 1400,
  bottom: 900,
  width: 1400,
  height: 859,
};

describe("Atlas-Panel Mindestgröße", () => {
  it("liegt bei 410×548", () => {
    expect(AI_CHAT_PANEL_MIN_WIDTH_PX).toBe(410);
    expect(AI_CHAT_PANEL_MIN_HEIGHT_PX).toBe(548);
  });

  it("hebt gespeicherte Größen unter das Minimum", () => {
    expect(clampPanelSize(300, 200, bounds)).toEqual({ width: 410, height: 548 });
  });

  it("verhindert Resize unter das Minimum", () => {
    expect(clampPanelSizeAtPosition(300, 200, 800, 200, bounds)).toEqual({
      width: 410,
      height: 548,
    });
  });
});
