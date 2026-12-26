/** @vitest-environment node */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const vendorsDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const partnersDir = join(vendorsDir, "../partners");

function read(relativeFromVendors: string) {
  return readFileSync(join(vendorsDir, relativeFromVendors), "utf8");
}

describe("Vendors Beteiligte detail-split wiring", () => {
  it("legacy vendor detail page redirects into partners hub", () => {
    const page = read("[vendorId]/page.tsx");
    expect(page).toContain("partnersVendorsHubUrl");
    expect(page).toContain('detailTab: "core"');
    expect(page).toContain("redirect(");
    expect(page).not.toContain("ShellPageTitle");
    expect(page).not.toContain("EntityNotesPanel");
  });

  it("partners hub passes searchParams into FinanceVendorsListPanel", () => {
    const page = readFileSync(join(partnersDir, "page.tsx"), "utf8");
    expect(page).toContain("FinanceVendorsListPanel searchParams={searchParams}");
    expect(page).toContain("vendorId?: string");
    expect(page).toContain("detailTab?: string");
  });

  it("FinanceVendorsClient uses ResizablePanelGroup split and hub nav", () => {
    const client = read("FinanceVendorsClient.tsx");
    expect(client).toContain("ResizablePanelGroup");
    expect(client).toContain("VendorDetailPanel");
    expect(client).toContain("usePartnersVendorsHubNav");
    expect(client).toContain('detailTab: "core"');
    expect(client).toContain("HUB_SHELL_CLASS");
    expect(client).toContain("VendorsBrowseList");
    expect(client).not.toContain("AppTable");
    expect(client).not.toContain("FinanceContactIconLinks");
  });

  it("VendorsBrowseList is an Item list without contact icon links", () => {
    const list = read("VendorsBrowseList.tsx");
    expect(list).toContain("ItemGroup");
    expect(list).toContain("vendor_number");
    expect(list).toContain("vendor.email");
    expect(list).not.toContain("AppTable");
    expect(list).not.toContain("FinanceContactIconLinks");
  });

  it("VendorDetailPanel exposes core/address/bank/contacts/notes tabs", () => {
    const panel = read("VendorDetailPanel.tsx");
    expect(panel).toContain('tab === "core"');
    expect(panel).toContain('tab === "address"');
    expect(panel).toContain('tab === "bank"');
    expect(panel).toContain('tab === "contacts"');
    expect(panel).toContain('tab === "notes"');
    expect(panel).toContain('entityType="vendor"');
    expect(panel).toContain("PartyAddressesSection");
    expect(panel).toContain("PartyBankAccountsSection");
    expect(panel).toContain("PartyContactsSection");
    expect(panel).toContain("FinanceContactIconLinks");
    expect(panel).toContain("updateVendor");
    expect(panel).toContain("common.save");
    expect(panel).not.toContain("VendorDetailEditButton");
    expect(panel).not.toContain("common.edit");
  });

  it("VendorDetailPanel saves in header left of contact icons with currency/locale pickers", () => {
    const panel = read("VendorDetailPanel.tsx");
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
    expect(panel).not.toMatch(
      /patchDraft\("default_language_code", e\.target\.value\)[\s\S]{0,80}<\s*\/\s*Input/,
    );
  });

  it("VendorDetailPanel uses Steuerdomizil + dynamic tax_id slots (no hard-coded vatId Input)", () => {
    const panel = read("VendorDetailPanel.tsx");
    expect(panel).toContain("tax_domicile_country_code");
    expect(panel).toContain("CountryCombobox");
    expect(panel).toContain("tax_id_");
    expect(panel).not.toMatch(/t\("financeCustomers\.vatId"\)[\s\S]{0,40}<Input/);
  });
});
