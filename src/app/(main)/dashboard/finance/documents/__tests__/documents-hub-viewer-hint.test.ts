import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const hub = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../FinanceDocumentsHubClient.tsx"),
  "utf8",
);
const shell = readFileSync(
  join(
    dirname(fileURLToPath(import.meta.url)),
    "../../../../../../components/finance/FinanceHubDocumentListShell.tsx",
  ),
  "utf8",
);

describe("Documents hub header", () => {
  it("zeigt keinen Vorschau-und-Anhänge-Hinweis mehr", () => {
    expect(hub).not.toContain("viewerNoteTitle");
    expect(shell).not.toContain("viewerNoteTitle");
  });
});
