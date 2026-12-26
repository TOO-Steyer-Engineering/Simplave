/** @vitest-environment node */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const customersDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const partnersDir = join(customersDir, "../partners");

function read(relativeFromCustomers: string) {
  return readFileSync(join(customersDir, relativeFromCustomers), "utf8");
}

describe("Customers Beteiligte detail-split wiring", () => {
  it("legacy customer detail page redirects into partners hub", () => {
    const page = read("[customerId]/page.tsx");
    expect(page).toContain("partnersCustomersHubUrl");
    expect(page).toContain('detailTab: "core"');
    expect(page).toContain("redirect(");
    expect(page).not.toContain("ShellPageTitle");
    expect(page).not.toContain("EntityNotesPanel");
  });

  it("partners hub passes searchParams into FinanceCustomersListPanel", () => {
    const page = readFileSync(join(partnersDir, "page.tsx"), "utf8");
    expect(page).toContain("FinanceCustomersListPanel searchParams={searchParams}");
    expect(page).toContain("customerId?: string");
    expect(page).toContain("detailTab?: string");
  });

  it("FinanceCustomersClient uses ResizablePanelGroup split and hub nav", () => {
    const client = read("FinanceCustomersClient.tsx");
    expect(client).toContain("ResizablePanelGroup");
    expect(client).toContain("CustomerDetailPanel");
    expect(client).toContain("CustomersBrowseList");
    expect(client).toContain("usePartnersCustomersHubNav");
    expect(client).toContain('detailTab: "core"');
    expect(client).toContain("HUB_SHELL_CLASS");
    expect(client).not.toContain("AppTable");
    expect(client).not.toContain("FinanceContactIconLinks");
  });

  it("CustomerDetailPanel exposes core/address/bank/contacts/notes tabs and live save", () => {
    const panel = read("CustomerDetailPanel.tsx");
    expect(panel).toContain('tab === "core"');
    expect(panel).toContain('tab === "address"');
    expect(panel).toContain('tab === "contacts"');
    expect(panel).toContain('tab === "notes"');
    expect(panel).toContain('entityType="customer"');
    expect(panel).toContain('tab === "bank"');
    expect(panel).toContain("PartyAddressesSection");
    expect(panel).toContain("PartyBankAccountsSection");
    expect(panel).toContain("PartyContactsSection");
    expect(panel).toContain("FinanceContactIconLinks");
    expect(panel).toContain("common.save");
    expect(panel).toContain("updateCustomer");
    expect(panel).not.toContain("CustomerDetailEditButton");
  });

  it("CustomerDetailPanel saves in header left of contact icons with currency/locale pickers", () => {
    const panel = read("CustomerDetailPanel.tsx");
    const saveIdx = panel.indexOf('t("common.save")');
    const iconsIdx = panel.indexOf("<FinanceContactIconLinks");
    expect(saveIdx).toBeGreaterThan(-1);
    expect(iconsIdx).toBeGreaterThan(-1);
    expect(saveIdx).toBeLessThan(iconsIdx);
    expect(panel).toContain("CurrencyCombobox");
    expect(panel).toContain("LOCALE_LABEL_KEYS");
    expect(panel).toContain("allowEmpty");
    expect(panel).not.toContain("<footer");
    expect(panel).not.toMatch(
      /patchDraft\("default_currency_code", e\.target\.value\)/,
    );
  });

  it("CustomerDetailPanel uses Steuerdomizil + dynamic tax_id slots (no hard-coded vatId Input)", () => {
    const panel = read("CustomerDetailPanel.tsx");
    expect(panel).toContain("tax_domicile_country_code");
    expect(panel).toContain("CountryCombobox");
    expect(panel).toContain("tax_id_");
    expect(panel).not.toMatch(/t\("financeCustomers\.vatId"\)[\s\S]{0,40}<Input/);
  });

  it("CustomersBrowseList mirrors employees Item list chrome", () => {
    const list = read("CustomersBrowseList.tsx");
    expect(list).toContain("ItemGroup");
    expect(list).toContain("ScrollArea");
    expect(list).not.toContain("FinanceContactIconLinks");
    expect(list).not.toContain("AppTable");
  });
});
