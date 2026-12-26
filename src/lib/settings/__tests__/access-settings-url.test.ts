import { describe, expect, it } from "vitest";
import {
  accessSettingsUrl,
  mergeAccessSettingsParams,
  parseAccessSettingsPanel,
  parseAccessSettingsParams,
} from "../access-settings-url";

describe("access settings URL", () => {
  it("parses supported params and normalizes an invalid tab", () => {
    expect(
      parseAccessSettingsParams(
        new URLSearchParams("userId=u1&tab=invalid&q=anna&status=suspended&role=r1"),
      ),
    ).toEqual({
      userId: "u1",
      tab: "account",
      q: "anna",
      status: "suspended",
      role: "r1",
    });
  });

  it("merges a patch without dropping the current user", () => {
    expect(
      mergeAccessSettingsParams(
        { userId: "u1", tab: "account", q: "", status: "", role: "" },
        { tab: "security" },
      ),
    ).toEqual({ userId: "u1", tab: "security", q: "", status: "", role: "" });
  });

  it("omits defaults from the generated URL", () => {
    expect(accessSettingsUrl({ userId: "u1", tab: "account", q: "", status: "", role: "" }))
      .toBe("/settings/access?userId=u1");
  });

  it("keeps the tenants tab in the URL", () => {
    expect(parseAccessSettingsParams(new URLSearchParams("userId=u1&tab=tenants"))).toEqual({
      userId: "u1",
      tab: "tenants",
      q: "",
      status: "",
      role: "",
    });
    expect(accessSettingsUrl({ userId: "u1", tab: "tenants" })).toBe(
      "/settings/access?userId=u1&tab=tenants",
    );
  });

  it("maps access submenu paths to persistent settings panels", () => {
    expect(parseAccessSettingsPanel("/settings/access")).toBeNull();
    expect(parseAccessSettingsPanel("/settings/access/roles")).toBe("roles");
    expect(parseAccessSettingsPanel("/settings/access/task-assignment")).toBe("assignment");
  });
});
