import { describe, expect, it } from "vitest";

import { legacyHubRedirectHref } from "../legacy-hub-redirects";

describe("Alte Listen-Adressen → Hub-Tab (im Proxy, vor dem Rendern)", () => {
  it("lenkt Angebote, Bestellungen und Rechnungen auf den Vertriebs-Hub", () => {
    expect(legacyHubRedirectHref("/dashboard/finance/finance-core-offers", new URLSearchParams())).toBe(
      "/dashboard/finance/sales?tab=offers",
    );
    expect(legacyHubRedirectHref("/dashboard/finance/finance-core-orders/", new URLSearchParams("q=tk"))).toBe(
      "/dashboard/finance/sales?tab=orders&q=tk",
    );
  });

  it("lässt Detailseiten und unbekannte Pfade in Ruhe", () => {
    expect(legacyHubRedirectHref("/dashboard/finance/finance-core-offers/abc", new URLSearchParams())).toBeNull();
    expect(legacyHubRedirectHref("/dashboard/finance/sales", new URLSearchParams("tab=offers"))).toBeNull();
  });
});
