import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const src = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../SystemStatusClient.tsx"),
  "utf8",
);

function sliceFn(name: string, nextName: string): string {
  const start = src.indexOf(`function ${name}`);
  const end = src.indexOf(`function ${nextName}`);
  return src.slice(start, end);
}

describe("SystemStatus action buttons", () => {
  it("hält Stoppen und Jetzt prüfen in einer gemeinsamen Button-Zeile", () => {
    const check = sliceFn("CheckButton", "RepairButton");
    expect(check).not.toMatch(/flex-col items-end/);
    expect(src).toMatch(/function StatusActions/);
    expect(src).toMatch(/n8n\.stop[\s\S]{0,200}<\/Button>/);
    expect(src).not.toMatch(
      /settings\.dataHostingStatus\.n8n\.stop[\s\S]{0,400}px-4 py-2/,
    );
  });
});
