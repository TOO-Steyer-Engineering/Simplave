/** @vitest-environment jsdom */

import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProjectCommercialsStrandSection } from "../ProjectCommercialsStrandSection";

describe("ProjectCommercialsStrandSection (Closure 07)", () => {
  it("renders heading, optional badge, and children", () => {
    render(
      <ProjectCommercialsStrandSection
        headingId="test-heading"
        badgeText="Strand A"
        title="Plan vs. invoice"
        description="Not the hours forecast."
      >
        <p>Child content</p>
      </ProjectCommercialsStrandSection>,
    );
    expect(screen.getByRole("heading", { name: "Plan vs. invoice" })).toBeTruthy();
    expect(screen.getByText("Strand A")).toBeTruthy();
    expect(screen.getByText("Not the hours forecast.")).toBeTruthy();
    expect(screen.getByText("Child content")).toBeTruthy();
  });
});
