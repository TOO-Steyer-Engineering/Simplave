import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const financeDir = join(dirname(fileURLToPath(import.meta.url)), "..");

const VERTRIEB_LEAVES = [
  ["finance-core-offers/page.tsx", "offers"],
  ["finance-core-orders/page.tsx", "orders"],
  ["finance-core-delivery-notes/page.tsx", "deliveryNotes"],
  ["finance-core-invoices/page.tsx", "invoices"],
  ["finance-core-credit-notes/page.tsx", "creditNotes"],
  ["finance-core-dunning/page.tsx", "dunning"],
  ["open-items/page.tsx", "openItems"],
] as const;

describe("Vertrieb Legacy-Blätter bleiben im Hub", () => {
  it.each(VERTRIEB_LEAVES)("%s leitet ohne embeddedInHub in den Vertrieb-Hub um", (rel, tab) => {
    const src = readFileSync(join(financeDir, rel), "utf8");
    expect(src).toMatch(/embeddedInHub/);
    expect(src).toMatch(/vertriebLegacySearchToHubHref/);
    expect(src).toMatch(new RegExp(`vertriebLegacySearchToHubHref\\("${tab}"`));
    expect(src).toMatch(/if\s*\(\s*!embeddedInHub\s*\)/);
  });

  it("öffnet Angebots-/Rechnungs-Create im Vertrieb-Hub", () => {
    const offersNew = readFileSync(join(financeDir, "finance-core-offers/new/page.tsx"), "utf8");
    const invoicesNew = readFileSync(join(financeDir, "finance-core-invoices/new/page.tsx"), "utf8");
    expect(offersNew).toMatch(/vertriebHubHref\("offers"/);
    expect(offersNew).not.toMatch(/Routes\.finance\.offers\}\?create=/);
    expect(invoicesNew).toMatch(/vertriebHubHref\("invoices"/);
    expect(invoicesNew).not.toMatch(/Routes\.finance\.invoicesCore\}\?create=/);
  });
});
