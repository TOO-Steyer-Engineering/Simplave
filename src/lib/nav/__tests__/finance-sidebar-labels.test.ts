import { describe, expect, it } from "vitest";

import deMessages from "@/i18n/messages/de";
import enMessages from "@/i18n/messages/en";
import { createTranslator, type Messages } from "@/i18n/server";

describe("Finance-Sidebar-Wortlaut", () => {
  it("de und en tragen Auftrag, Steuerung und Umsatz → Gewinn", () => {
    const de = createTranslator(deMessages as Messages);
    const en = createTranslator(enMessages as Messages);
    expect(de("nav.crm")).toBe("Akquise");
    expect(de("nav.sales")).toBe("Vertrieb");
    expect(de("nav.crmOpportunities")).toBe("Chancen");
    expect(de("finance.navigation.groupAuftrag")).toBe("Auftrag");
    expect(de("finance.navigation.groupSteuerung")).toBe("Steuerung");
    expect(de("finance.navigation.steering")).toBe("Umsatz → Gewinn");
    expect(de("finance.steeringSingleView.pageTitle")).toBe("Umsatz → Gewinn");
    expect(de("finance.navigation.planBudget")).toBe("Plan");
    expect(en("nav.crm")).toBe("Acquisition");
    expect(en("nav.sales")).toBe("Sales");
    expect(en("finance.navigation.groupAuftrag")).toBe("Order flow");
    expect(en("finance.navigation.groupSteuerung")).toBe("Steering");
    expect(en("finance.navigation.steering")).toBe("Revenue → profit");
    expect(en("finance.steeringSingleView.pageTitle")).toBe("Revenue → profit");
    expect(en("finance.navigation.planBudget")).toBe("Plan");
  });
});
