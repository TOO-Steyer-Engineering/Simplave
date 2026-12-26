import { describe, expect, it } from "vitest";
import { withSearchParam } from "@/lib/url/with-search-param";

describe("withSearchParam", () => {
  it("setzt einen Param an einen Pfad ohne Query", () => {
    expect(withSearchParam("/dashboard/tasks", "", "task", "abc")).toBe(
      "/dashboard/tasks?task=abc",
    );
  });

  it("ersetzt denselben Param und lässt andere stehen", () => {
    expect(withSearchParam("/dashboard/tasks", "q=x&task=old", "task", "new")).toBe(
      "/dashboard/tasks?q=x&task=new",
    );
  });

  it("entfernt den Param und lässt den Pfad ohne leeres Fragezeichen", () => {
    expect(withSearchParam("/dashboard/tasks", "task=abc", "task", null)).toBe(
      "/dashboard/tasks",
    );
  });
});
