import { describe, expect, it } from "vitest";
import type { MetricDomain } from "@/lib/dashboard/metric-types";

describe("MetricDomain", () => {
  it("accepts the crm domain", () => {
    const domain: MetricDomain = "crm";
    expect(domain).toBe("crm");
  });
});
