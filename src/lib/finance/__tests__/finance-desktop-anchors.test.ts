import { describe, expect, it } from "vitest";
import de from "@/i18n/messages/de";
import { FINANCE_DESKTOP_ANCHORS } from "../finance-desktop-anchors";

describe("finance-desktop-anchors", () => {
  it("defines one-pager section order Überblick → Bald fällig → Offen → Gezahlt", () => {
    expect(FINANCE_DESKTOP_ANCHORS.map((a) => a.id)).toEqual([
      "analyse",
      "cash",
      "bestand",
      "bewegung",
    ]);
    expect(FINANCE_DESKTOP_ANCHORS.map((a) => a.labelKey)).toEqual([
      "finance.steeringView.analysis",
      "finance.steeringView.soonDue",
      "finance.steeringView.stock",
      "finance.steeringView.movement",
    ]);
    expect(de.finance.steeringView.analysis).toBe("Überblick");
    expect(de.finance.steeringView.soonDue).toBe("Bald fällig");
    expect(de.finance.steeringView.stock).toBe("Offen");
    expect(de.finance.steeringView.movement).toBe("Gezahlt");
  });
});
