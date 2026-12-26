import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = dirname(fileURLToPath(import.meta.url));
const pageSource = readFileSync(join(dir, "../page.tsx"), "utf8");
const clientSource = readFileSync(join(dir, "../FinanceDunningClient.tsx"), "utf8");
const shellSource = readFileSync(
  join(dir, "../../../../../../components/finance/FinanceDocumentBrowseListShell.tsx"),
  "utf8",
);

describe("Mahnung Atlas-Hinweis im Browse-Header", () => {
  it("legt Atlas nicht mehr als ui-section über der Liste ab", () => {
    expect(pageSource).not.toMatch(/ui-section[\s\S]{0,80}AiDunningPanel/);
  });

  it("öffnet den Mahn-Entwurf als Modal aus der Kopfzeile, nicht unter der Liste", () => {
    expect(clientSource).toMatch(/dashboard\.aiAssistant\.dunning\.openPanel/);
    expect(clientSource).toMatch(/setDraftOpen\(true\)/);
    expect(clientSource).toMatch(/<Dialog[\s\S]*<AiDunningPanel/);
    expect(clientSource).not.toMatch(
      /<\/FinanceDocumentBrowseListShell>\s*\{showAtlasPanel \? \(\s*<AiDunningPanel/,
    );
  });

  it("setzt den Atlas-Text als Hint-SVG direkt links vor Spalten", () => {
    expect(clientSource).toMatch(/dashboard\.aiAssistant\.dunning\.title/);
    expect(clientSource).toMatch(/hint=\{/);
    expect(shellSource).toMatch(/FinanceBrowsePageHintButton/);
    expect(shellSource).toMatch(
      /FinanceBrowsePageHintButton[\s\S]+?\{toolbarEnd\}/,
    );
  });
});
