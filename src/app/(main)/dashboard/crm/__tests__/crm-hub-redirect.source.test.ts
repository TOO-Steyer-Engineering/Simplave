import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..");

function src(rel: string) {
  return readFileSync(join(dir, rel), "utf8");
}

describe("CRM Legacy-Redirects", () => {
  it("Hub-Page redirected über crmHubRedirectHref und rendert keinen CrmHubHeader", () => {
    const page = src("page.tsx");
    expect(page).toContain("crmHubRedirectHref");
    expect(page).toMatch(/redirect\(crmHubRedirectHref\(/);
    expect(page).not.toContain("CrmHubHeader");
    expect(page).not.toContain("CrmCustomersClient");
    expect(page).not.toContain("PipelineBoardClient");
  });

  it("Listen landen im Vertrieb-Hub bzw. Partner-Kunden", () => {
    expect(src("pipeline/page.tsx")).toContain('vertriebCanonicalHref("pipeline")');
    expect(src("leads/page.tsx")).toContain('vertriebCanonicalHref("leads")');
    expect(src("leads/new/page.tsx")).toContain('vertriebCanonicalHref("leads")');
    expect(src("opportunities/page.tsx")).toContain('vertriebCanonicalHref("opportunities")');
    expect(src("customers/page.tsx")).toContain('partnerCanonicalHref("customers")');
  });

  it("CRM-Kundendetail redirected auf Finance-Kunde", () => {
    const page = src("customers/[customerId]/page.tsx");
    expect(page).toContain("Routes.finance.customer");
    expect(page).toMatch(/redirect\(Routes\.finance\.customer\(/);
    expect(page).not.toContain("CrmCustomerDetailClient");
  });
});
