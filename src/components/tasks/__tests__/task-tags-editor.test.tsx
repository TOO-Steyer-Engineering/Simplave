/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string, vars?: Record<string, string | number>) =>
    vars ? `${key}:${JSON.stringify(vars)}` : key,
}));

vi.mock("@/lib/ui/app-toast", () => ({
  appToast: { error: vi.fn(), success: vi.fn(), warning: vi.fn(), info: vi.fn(), dismiss: vi.fn() },
}));

import { TaskTagsEditor } from "@/components/tasks/TaskTagsEditor";

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  Element.prototype.scrollIntoView = vi.fn();
});

describe("TaskTagsEditor", () => {
  it("wählt zwei Vorschläge nacheinander ohne den Editor zu schließen", () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <TaskTagsEditor value={[]} suggestions={["Dringend", "Intern"]} onChange={onChange} />,
    );

    fireEvent.click(screen.getByText("Dringend"));
    expect(onChange).toHaveBeenCalledWith(["Dringend"]);
    rerender(
      <TaskTagsEditor value={["Dringend"]} suggestions={["Dringend", "Intern"]} onChange={onChange} />,
    );
    fireEvent.click(screen.getByText("Intern"));
    expect(onChange).toHaveBeenLastCalledWith(["Dringend", "Intern"]);
    expect(screen.getByPlaceholderText("dashboard.tasks.tagsSearch")).toBeTruthy();
  });

  it("übernimmt den hervorgehobenen Vorschlag per Enter ohne Suchtext", () => {
    const onChange = vi.fn();
    render(
      <TaskTagsEditor value={[]} suggestions={["Dringend", "Intern"]} onChange={onChange} />,
    );

    fireEvent.keyDown(screen.getByPlaceholderText("dashboard.tasks.tagsSearch"), { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith(["Dringend"]);
  });

  it("legt einen neuen Tag über die Anlegen-Zeile an, auch wenn Vorschläge existieren", () => {
    const onChange = vi.fn();
    render(
      <TaskTagsEditor value={[]} suggestions={["Dringend"]} onChange={onChange} />,
    );

    const input = screen.getByPlaceholderText("dashboard.tasks.tagsSearch");
    fireEvent.change(input, { target: { value: "Kunde" } });
    fireEvent.click(screen.getByText('dashboard.tasks.tagsCreate:{"name":"Kunde"}'));
    expect(onChange).toHaveBeenCalledWith(["Kunde"]);
  });

  it("legt einen neuen Tag per Enter an und ignoriert Duplikate case-insensitive", () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <TaskTagsEditor value={[]} suggestions={[]} onChange={onChange} />,
    );

    const input = screen.getByPlaceholderText("dashboard.tasks.tagsSearch");
    fireEvent.change(input, { target: { value: "Neu" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith(["Neu"]);

    rerender(<TaskTagsEditor value={["Neu"]} suggestions={[]} onChange={onChange} />);
    fireEvent.change(input, { target: { value: "neu" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
