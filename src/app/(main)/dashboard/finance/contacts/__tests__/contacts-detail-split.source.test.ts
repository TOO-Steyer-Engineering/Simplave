/** @vitest-environment node */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const contactsDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const partnersDir = join(contactsDir, "../partners");

function read(relativeFromContacts: string) {
  return readFileSync(join(contactsDir, relativeFromContacts), "utf8");
}

describe("Contacts Beteiligte detail-split wiring", () => {
  it("legacy contact detail page redirects into partners hub", () => {
    const page = read("[partyType]/[contactId]/page.tsx");
    expect(page).toContain("partnersContactsHubUrl");
    expect(page).toContain('detailTab: "core"');
    expect(page).toContain("redirect(");
    expect(page).not.toContain("ShellPageTitle");
    expect(page).not.toContain("ContactDetailEditButton");
  });

  it("partners hub passes searchParams into FinanceContactsListPanel", () => {
    const page = readFileSync(join(partnersDir, "page.tsx"), "utf8");
    expect(page).toContain("FinanceContactsListPanel searchParams={searchParams}");
    expect(page).toContain("contactId?: string");
    expect(page).toContain("partyType?: string");
    expect(page).toContain("detailTab?: string");
  });

  it("FinanceContactsClient uses ContactsBrowseList split chrome without AppTable list", () => {
    const client = read("FinanceContactsClient.tsx");
    expect(client).toContain('from "./ContactsBrowseList"');
    expect(client).toContain("ContactsBrowseList");
    expect(client).toContain("ResizablePanelGroup");
    expect(client).toContain("ContactDetailPanel");
    expect(client).toContain("usePartnersContactsHubNav");
    expect(client).toContain('detailTab: "core"');
    expect(client).toContain("HUB_SHELL_CLASS");
    expect(client).not.toContain("AppTable");
    expect(client).not.toContain("FinanceContactIconLinks");
  });

  it("ContactsBrowseList uses Item rows without channel icon links", () => {
    const browse = read("ContactsBrowseList.tsx");
    expect(browse).toContain("ItemGroup");
    expect(browse).toContain("ItemDescription");
    expect(browse).toContain("onSelect");
    expect(browse).not.toContain("FinanceContactIconLinks");
    expect(browse).not.toContain("AppTable");
  });

  it("ContactDetailPanel exposes core/notes tabs and header channel icons", () => {
    const panel = read("ContactDetailPanel.tsx");
    expect(panel).toContain('tab === "core"');
    expect(panel).toContain('tab === "notes"');
    expect(panel).toContain("finance.partners.selectContact");
    expect(panel).toContain("FinanceContactIconLinks");
    expect(panel).toContain("updatePartnerContact");
    expect(panel).toContain("common.save");
    expect(panel).not.toContain("ContactDetailEditButton");
    expect(panel).not.toContain("common.edit");
  });
});
