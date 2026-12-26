import { describe, expect, it } from "vitest";
import {
  employeesHubUrl,
  isPersonalEmployeesHubPath,
  parseEmployeesHubParams,
} from "../employees-hub-url";

describe("employeesHubUrl personal hub", () => {
  it("erkennt den Personal-Hub-Pfad", () => {
    expect(isPersonalEmployeesHubPath("/dashboard/hr")).toBe(true);
    expect(isPersonalEmployeesHubPath("/dashboard/hr/hr-core-employees")).toBe(false);
  });

  it("bleibt im Personal-Hub mit L3 tab=employees", () => {
    expect(
      employeesHubUrl({ employee: "emp-1", tab: "org" }, "/dashboard/hr"),
    ).toBe("/dashboard/hr?tab=employees&employee=emp-1&detailTab=org");
  });

  it("nutzt tab= auf der Standalone-Route", () => {
    expect(
      employeesHubUrl({ employee: "emp-1", tab: "org" }, "/dashboard/hr/hr-core-employees"),
    ).toBe("/dashboard/hr/hr-core-employees?employee=emp-1&tab=org");
  });

  it("parst detailTab im eingebetteten Hub", () => {
    const params = parseEmployeesHubParams(
      new URLSearchParams("tab=employees&employee=emp-1&detailTab=pay"),
      "/dashboard/hr",
    );
    expect(params.tab).toBe("pay");
    expect(params.employee).toBe("emp-1");
  });

  it("parst detailTab ohne pathname wenn RSC tab gestrippt hat", () => {
    const params = parseEmployeesHubParams({ employee: "emp-1", detailTab: "profile" });
    expect(params.tab).toBe("profile");
  });
});
