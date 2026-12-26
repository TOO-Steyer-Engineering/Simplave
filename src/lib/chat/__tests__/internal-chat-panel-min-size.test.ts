import { describe, expect, it } from "vitest";

import {
  clampPanelSize,
  clampPanelSizeAtPosition,
} from "@/lib/ai/use-ai-chat-shell-bounds";
import {
  INTERNAL_CHAT_PANEL_MIN_HEIGHT_PX,
  INTERNAL_CHAT_PANEL_MIN_SIZE,
  INTERNAL_CHAT_PANEL_MIN_WIDTH_PX,
} from "@/lib/chat/internal-chat-ui-storage";

const bounds = {
  left: 0,
  top: 41,
  right: 1400,
  bottom: 900,
  width: 1400,
  height: 859,
};

describe("Internal-Chat-Panel Mindestgröße", () => {
  it("liegt bei 565×370", () => {
    expect(INTERNAL_CHAT_PANEL_MIN_WIDTH_PX).toBe(565);
    expect(INTERNAL_CHAT_PANEL_MIN_HEIGHT_PX).toBe(370);
    expect(INTERNAL_CHAT_PANEL_MIN_SIZE).toEqual({ width: 565, height: 370 });
  });

  it("hebt gespeicherte Größen unter das Minimum", () => {
    expect(
      clampPanelSize(400, 200, bounds, 16, INTERNAL_CHAT_PANEL_MIN_SIZE),
    ).toEqual({ width: 565, height: 370 });
  });

  it("verhindert Resize unter das Minimum", () => {
    expect(
      clampPanelSizeAtPosition(
        400,
        200,
        800,
        400,
        bounds,
        16,
        INTERNAL_CHAT_PANEL_MIN_SIZE,
      ),
    ).toEqual({ width: 565, height: 370 });
  });
});
