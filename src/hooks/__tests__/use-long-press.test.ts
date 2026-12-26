/** @vitest-environment jsdom */

import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useLongPress } from "@/hooks/use-long-press";

function mouseEvent() {
  return {
    preventDefault: vi.fn(),
    stopPropagation: vi.fn(),
  };
}

describe("useLongPress", () => {
  it("unterbindet Context-Menue und Click nach Long-Press", () => {
    vi.useFakeTimers();
    const onLongPress = vi.fn();
    const onClick = vi.fn();
    const { result } = renderHook(() => useLongPress(onLongPress, { onClick }));

    const context = mouseEvent();
    act(() => {
      result.current.onContextMenu(context as never);
    });
    expect(context.preventDefault).toHaveBeenCalledTimes(1);
    expect(context.stopPropagation).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.onPointerDown({ button: 0 } as never);
    });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(onLongPress).toHaveBeenCalledTimes(1);

    const click = mouseEvent();
    act(() => {
      result.current.onClick(click as never);
    });
    expect(click.preventDefault).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();

    vi.useRealTimers();
  });

  it("loest normalen Click ohne Long-Press aus", () => {
    vi.useFakeTimers();
    const onLongPress = vi.fn();
    const onClick = vi.fn();
    const { result } = renderHook(() => useLongPress(onLongPress, { onClick }));

    act(() => {
      result.current.onPointerDown({ button: 0 } as never);
      result.current.onPointerUp();
    });
    const click = mouseEvent();
    act(() => {
      result.current.onClick(click as never);
    });
    expect(onLongPress).not.toHaveBeenCalled();
    expect(onClick).toHaveBeenCalledTimes(1);

    vi.useRealTimers();
  });
});
