import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const clientSrc = readFileSync(
  new URL("../LocationsListClient.tsx", import.meta.url),
  "utf8",
);

describe("locations create dialog", () => {
  it("opens create in a Dialog instead of an inline CompanySection", () => {
    expect(clientSrc).toContain("{createOpen ? (");
    expect(clientSrc).toMatch(/\{createOpen \? \([\s\S]*?<Dialog /);
    expect(clientSrc).not.toMatch(/\{createOpen \? \([\s\S]*?<CompanySection/);
  });
});
