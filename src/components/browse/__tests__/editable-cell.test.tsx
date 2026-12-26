/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EditableCell } from "@/components/browse/editable-cell";

describe("EditableCell", () => {
  it("zeigt im disabled-Zustand nur das Display ohne Öffnen-Button", () => {
    render(
      <EditableCell
        disabled
        display={<span>Status: offen</span>}
        editor={<input aria-label="Editor" />}
        open={false}
        onOpen={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText("Status: offen")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("ruft onOpen beim Klick auf das Display auf", () => {
    const onOpen = vi.fn();
    render(
      <EditableCell
        display={<span>Status: offen</span>}
        editor={<input aria-label="Editor" />}
        open={false}
        onOpen={onOpen}
        onClose={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByText("Status: offen"));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("zeigt den Editor außerhalb eines overflow-hidden Wrappers", () => {
    render(
      <div data-testid="overflow" style={{ overflow: "hidden" }}>
        <EditableCell
          display={<span>Status: offen</span>}
          editor={<input aria-label="Editor" />}
          open
          onOpen={vi.fn()}
          onClose={vi.fn()}
        />
      </div>,
    );

    const editor = screen.getByLabelText("Editor");
    expect(editor).toBeTruthy();
    expect(screen.getByTestId("overflow").contains(editor)).toBe(false);
  });
});
