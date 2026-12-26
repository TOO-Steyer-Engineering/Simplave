import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../../../app/globals.css", import.meta.url), "utf8");
// Varianten liegen in button-classes.ts; button.tsx setzt sie nur zusammen.
const buttonSrc =
  readFileSync(new URL("../../../components/ui/button.tsx", import.meta.url), "utf8") +
  readFileSync(new URL("../../../components/ui/button-classes.ts", import.meta.url), "utf8");

function stripCssComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "");
}

function extractAtLayerBodies(source: string, layer: string): string {
  const marker = `@layer ${layer}`;
  let bodies = "";
  let searchFrom = 0;
  while (true) {
    const start = source.indexOf(marker, searchFrom);
    if (start < 0) return bodies;
    const brace = source.indexOf("{", start);
    if (brace < 0) return bodies;
    let depth = 0;
    for (let i = brace; i < source.length; i++) {
      if (source[i] === "{") depth += 1;
      else if (source[i] === "}") {
        depth -= 1;
        if (depth === 0) {
          bodies += source.slice(brace + 1, i);
          searchFrom = i + 1;
          break;
        }
      }
    }
  }
}

function stripAtLayerBlocks(source: string): string {
  let out = source;
  const marker = /@layer\s+[\w-]+\s*\{/;
  while (true) {
    const match = marker.exec(out);
    if (!match || match.index === undefined) return out;
    const brace = match.index + match[0].length - 1;
    let depth = 0;
    let end = -1;
    for (let i = brace; i < out.length; i++) {
      if (out[i] === "{") depth += 1;
      else if (out[i] === "}") {
        depth -= 1;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    if (end < 0) return out;
    out = `${out.slice(0, match.index)}${out.slice(end + 1)}`;
  }
}

const BUTTON_INHERIT = /button\s*\{\s*color:\s*inherit\s*;?\s*\}/;

describe("Primär-Button-Text folgt --fg-on-accent", () => {
  it("setzt den Default-Button auf text-[var(--fg-on-accent)]", () => {
    expect(buttonSrc).toContain(
      // Abgedunkelte Markenfarbe, damit Weiß darauf ≥ 4.5:1 erreicht (globals.css).
      "border-[var(--theme-button-primary-bg)] bg-[var(--theme-button-primary-bg)] text-[var(--fg-on-accent)]",
    );
  });

  it("tauscht Primär- und Sekundärfarbe auf Hover (default ↔ outline)", () => {
    expect(buttonSrc).toContain(
      "hover:border-[var(--theme-brand-secondary)] hover:bg-[var(--theme-brand-secondary)]",
    );
    expect(buttonSrc).toContain(
      "hover:border-[var(--theme-brand-primary)] hover:bg-[var(--theme-brand-primary)]",
    );
    expect(buttonSrc).not.toContain("hover:bg-[var(--color-accent-600)]");
  });

  it("hält button color:inherit in @layer base, nicht unlayered über den Utilities", () => {
    const stripped = stripCssComments(css);
    expect(extractAtLayerBodies(stripped, "base")).toMatch(BUTTON_INHERIT);
    expect(stripAtLayerBlocks(stripped)).not.toMatch(BUTTON_INHERIT);
  });
});
