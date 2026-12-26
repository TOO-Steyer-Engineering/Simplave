/** @vitest-environment jsdom */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { BackButton } from "@/components/ui/back-button";

function read(rel: string) {
  return readFileSync(join(process.cwd(), rel), "utf8");
}

describe("BackButton", () => {
  it("ist ein Icon-Knopf im Close-Stil ohne sichtbaren Text", () => {
    const onClick = vi.fn();
    render(<BackButton aria-label="Zurück" onClick={onClick} />);
    const button = screen.getByRole("button", { name: "Zurück" });
    expect(button.getAttribute("data-back-button")).toBe("");
    expect(button.className).toMatch(/(?:^|\s)size-8(?:\s|$)/);
    expect(button.textContent?.replace(/\s+/g, "")).toBe("");
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe("Zurück-Chrome nutzt BackButton", () => {
  it("ersetzt Text-Zurück in der Dateiablage und Ghost-Zurück im Chat", () => {
    const files = read("src/app/(main)/dashboard/files/FilesClient.tsx");
    const chat = read("src/components/chat/InternalChatPanel.tsx");
    // Dateiablage: Navigation nur noch über Breadcrumb, kein Zurück-Knopf
    // (siehe files-client-mobile.source.test.ts), also auch kein Text-Zurück.
    expect(files).toContain("<FilesBreadcrumb");
    expect(files).not.toMatch(/variant="ghost"[\s\S]{0,120}\{t\("common.back"\)\}/);
    expect(chat).toContain("BackButton");
    expect(chat).not.toMatch(
      /variant="ghost"[\s\S]{0,160}aria-label=\{t\("dashboard.internalChat.back"\)\}/,
    );
  });
});
