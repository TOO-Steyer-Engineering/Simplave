import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const clientSource = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../TasksListClient.tsx"),
  "utf8",
);

describe("TasksListClient collection hub scroll", () => {
  it("sperrt den Shell-Scroll nicht, wenn die Liste in einer Sammlung hängt", () => {
    expect(clientSource).toMatch(/lockShellScroll=\{!scope\?\.collectionId\}/);
  });
});
