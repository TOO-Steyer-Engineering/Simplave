/** @vitest-environment jsdom */

import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { PlanningNoProjectBanner } from "./PlanningNoProjectBanner";

describe("PlanningNoProjectBanner", () => {
  it("shows the missing-project hint and links to the project list", () => {
    render(
      <PlanningNoProjectBanner
        title="Kein Projekt vorhanden"
        hint="Der Kalender bleibt nutzbar. Lege ein Projekt an, um Einsätze zuzuordnen."
        linkLabel="Zur Projektliste"
        href="/dashboard/projects/list"
      />,
    );

    expect(screen.getByRole("status").textContent).toContain("Kein Projekt vorhanden");
    expect(screen.getByRole("link", { name: "Zur Projektliste" }).getAttribute("href")).toBe(
      "/dashboard/projects/list",
    );
    expect(screen.getByRole("link", { name: "Zur Projektliste" }).className).toMatch(/h-\[44px\]/);
  });
});
