/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../globals.css", import.meta.url), "utf8");
const inputSrc = readFileSync(
  new URL("../../components/ui/input.tsx", import.meta.url),
  "utf8",
);

function firstHtmlDarkBlock(source: string): string {
  const start = source.indexOf("html.dark {");
  expect(start).toBeGreaterThanOrEqual(0);
  const end = source.indexOf("}", start);
  return source.slice(start, end + 1);
}

describe("Dark-Mode-Lesbarkeit nativer Formularfelder", () => {
  it("setzt color-scheme dark auf html.dark, nicht nur auf date/select", () => {
    expect(firstHtmlDarkBlock(css)).toMatch(/color-scheme:\s*dark/);
  });

  it("erzwingt helle Eingabeschrift inkl. Autofill", () => {
    expect(css).toMatch(
      /html\.dark\s+input:-webkit-autofill[\s\S]*-webkit-text-fill-color:\s*var\(--shell-text-primary\)/,
    );
    expect(css).toMatch(
      /html\.dark\s+input,\s*\n\s*html\.dark\s+textarea,\s*\n\s*html\.dark\s+select\s*\{[\s\S]*color-scheme:\s*dark/,
    );
  });

  it("setzt am shadcn-Input explizit text-foreground (nicht nur file:)", () => {
    const className = inputSrc.match(/className=\{cn\(\s*["`]([^"`]+)["`]/s)?.[1] ?? "";
    expect(className.replaceAll("file:text-foreground", "")).toMatch(/\btext-foreground\b/);
  });
});
