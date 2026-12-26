/** @vitest-environment jsdom */
import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import { OfficeZoomToolbar } from "../OfficeZoomToolbar";

describe("OfficeZoomToolbar", () => {
  it("zeigt Vergrößern und Verkleinern", () => {
    render(
      <I18nProvider
        locale="de"
        messages={{ office: { zoomIn: "Vergrößern", zoomOut: "Verkleinern" } }}
      >
        <OfficeZoomToolbar scale={1} onZoomIn={vi.fn()} onZoomOut={vi.fn()} />
      </I18nProvider>,
    );
    expect(screen.getByRole("button", { name: "Verkleinern" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Vergrößern" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Verkleinern" }).textContent).not.toMatch(/Verkleinern/);
    expect(screen.getByRole("button", { name: "Vergrößern" }).textContent).not.toMatch(/Vergrößern/);
  });
});
