import { describe, expect, it } from "vitest";

import {
  defaultEmployeeRoleIds,
  resolveEmployeeAccountDisplayName,
  resolveEmployeeAccountEmail,
} from "@/lib/hr/employee-account-helpers";

describe("resolveEmployeeAccountEmail", () => {
  it("prefers work email over private email", () => {
    expect(resolveEmployeeAccountEmail("work@example.com", "private@example.com")).toBe(
      "work@example.com",
    );
  });

  it("falls back to private email", () => {
    expect(resolveEmployeeAccountEmail(null, "private@example.com")).toBe("private@example.com");
  });
});

describe("resolveEmployeeAccountDisplayName", () => {
  it("joins first and last name", () => {
    expect(resolveEmployeeAccountDisplayName("Stefan", "Becker")).toBe("Stefan Becker");
  });

  it("uses fallback when names are empty", () => {
    expect(resolveEmployeeAccountDisplayName("", "", "Fallback Name")).toBe("Fallback Name");
  });
});

describe("defaultEmployeeRoleIds", () => {
  it("selects employee role case-insensitively", () => {
    expect(
      defaultEmployeeRoleIds([
        { id: "r1", name: "admin" },
        { id: "r2", name: "Employee" },
      ]),
    ).toEqual(["r2"]);
  });
});
