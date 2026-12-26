import { describe, expect, it } from "vitest";
import { interpolateTokens } from "@/lib/templates/interpolate";

describe("interpolateTokens timesheet", () => {
  const vars: Record<string, string> = {
    "employee.name": "Erika Musterfrau",
    "customer.name": "MMA Musterprojekt",
    "timesheet.month": "August",
    "timesheet.year": "2026",
    "timesheet.version": "1",
    "company.name": "Mustermann",
  };
  const resolver = (k: string) => vars[k] ?? "";

  it("füllt employee, customer, timesheet, company", () => {
    expect(
      interpolateTokens(
        "{{employee.name}} | {{customer.name}} | {{timesheet.month}} {{timesheet.year}} v{{timesheet.version}} | {{company.name}}",
        resolver,
      ),
    ).toBe("Erika Musterfrau | MMA Musterprojekt | August 2026 v1 | Mustermann");
  });

  it("unbekannte Prefixes bleiben leer", () => {
    expect(interpolateTokens("{{secret.value}}", resolver)).toBe("");
  });
});
