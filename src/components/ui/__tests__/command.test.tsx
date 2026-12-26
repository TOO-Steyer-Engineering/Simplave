/** @vitest-environment jsdom */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Command } from "@/components/ui/command";

describe("Command", () => {
  it("füllt nicht die Parent-Höhe (Popover darf die weiße Karte nicht strecken)", () => {
    render(<Command>Liste</Command>);
    const el = document.querySelector("[data-slot=command]");
    expect(el).toBeTruthy();
    expect(el!.className).toContain("w-full");
    expect(el!.className).not.toMatch(/\bsize-full\b/);
    expect(el!.className).not.toMatch(/\bh-full\b/);
  });

  it("zentriert den Command-Dialog vertikal und horizontal", () => {
    const src = readFileSync(resolve(process.cwd(), "src/components/ui/command.tsx"), "utf8");
    expect(src).toMatch(/top-1\/2 left-1\/2/);
    expect(src).toMatch(/-translate-x-1\/2 -translate-y-1\/2/);
    expect(src).not.toMatch(/top-\[min\(12vh/);
    expect(src).not.toMatch(/translate-y-0/);
  });
});
