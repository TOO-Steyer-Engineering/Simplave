/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DatevConnectionCard } from "../DatevConnectionCard";

describe("DatevConnectionCard", () => {
  it("shows advisor and client numbers with full labels", () => {
    render(
      <DatevConnectionCard
        name="Kanzlei Müller"
        program="LODAS"
        advisorNo="12345"
        clientNo="67890"
        advisorLabel="Beraternummer"
        clientLabel="Mandantennummer"
      />,
    );

    expect(screen.getByText("Kanzlei Müller")).toBeTruthy();
    expect(screen.getByText("LODAS")).toBeTruthy();
    expect(screen.getByText("Beraternummer")).toBeTruthy();
    expect(screen.getByText("Mandantennummer")).toBeTruthy();
    expect(screen.getByText("12345")).toBeTruthy();
    expect(screen.getByText("67890")).toBeTruthy();
  });
});
