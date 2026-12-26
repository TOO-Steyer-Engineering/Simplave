import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..");

const FINANZEN_LEAVES = [
  ["steering/page.tsx", "steering"],
  ["plan-budget/page.tsx", "planBudget"],
  ["payments/page.tsx", "payments"],
  ["datev-export/page.tsx", "datevExport"],
] as const;

describe("Finanzen Legacy-Blätter bleiben im Hub", () => {
  it.each(FINANZEN_LEAVES)("%s leitet ohne embeddedInHub in den Finanzen-Hub um", (rel, tab) => {
    const src = readFileSync(join(dir, rel), "utf8");
    expect(src).toMatch(/embeddedInHub/);
    expect(src).toMatch(/finanzenLegacySearchToHubHref/);
    expect(src).toMatch(new RegExp(`finanzenLegacySearchToHubHref\\("${tab}"`));
    expect(src).toMatch(/if\s*\(\s*!embeddedInHub\s*\)/);
  });

  it("hält Steuerung, Plan/Budget und Kreditoren-Saves im Hub", () => {
    const steering = readFileSync(join(dir, "steering/page.tsx"), "utf8");
    const planActions = readFileSync(join(dir, "plan-budget/actions.ts"), "utf8");
    const apNew = readFileSync(join(dir, "finance-core-accounts-payable/new/page.tsx"), "utf8");
    const apDetail = readFileSync(join(dir, "finance-core-accounts-payable/[id]/actions.ts"), "utf8");
    expect(steering).toMatch(/finanzenHubHref\("steering"/);
    expect(steering).not.toMatch(/Routes\.finance\.steering\}\?\$\{/);
    expect(planActions).toMatch(/finanzenHubHref\("planBudget"/);
    expect(planActions).not.toMatch(/const PATH = Routes\.finance\.planBudget/);
    expect(apNew).toMatch(/incomingInvoicesHubHref\(/);
    expect(apDetail).toMatch(/incomingInvoicesHubHref\(/);
  });

  it("leitet Eingangsrechnungen in den Vertrieb (Rechnungen, Richtung Eingang) um", () => {
    const ap = readFileSync(join(dir, "finance-core-accounts-payable/page.tsx"), "utf8");
    expect(ap).toMatch(/if\s*\(\s*!embeddedInHub\s*\)/);
    expect(ap).toMatch(/vertriebLegacySearchToHubHref\("invoices"[\s\S]*richtung: "eingang"/);
  });
});
