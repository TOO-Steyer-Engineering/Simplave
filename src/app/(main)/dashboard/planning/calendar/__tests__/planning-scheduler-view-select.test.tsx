/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PLANNING_VIEW_PARAMS } from "../planning-scheduler-adapters";
import { PlanningSchedulerViewSelect } from "../PlanningSchedulerViewSelect";

const labels: Record<(typeof PLANNING_VIEW_PARAMS)[number], string> = {
  day: "Tag",
  week: "Woche",
  month: "Monat",
  quarter: "Quartal",
  year: "Jahr",
};

describe("PlanningSchedulerViewSelect", () => {
  it("zeigt die aktuelle Ansicht als Select-Button", () => {
    render(
      <PlanningSchedulerViewSelect
        value="week"
        onValueChange={vi.fn()}
        getLabel={(view) => labels[view]}
        ariaLabel="Ansicht"
      />,
    );

    const trigger = screen.getByRole("combobox", { name: "Ansicht" });
    expect(trigger.getAttribute("data-planning-view-select")).toBe("");
    expect(trigger.textContent).toContain("Woche");

    fireEvent.click(trigger);
    expect(screen.getByRole("option", { name: "Monat" })).toBeTruthy();
  });
});
