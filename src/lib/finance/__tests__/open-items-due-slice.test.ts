import { describe, expect, it } from "vitest";
import {
  OPEN_ITEMS_DUE_SOON_DAYS,
  addUtcDaysToIsoDate,
  dueDateInDueSoonWindow,
  parseOpenItemsDueSlice,
} from "../open-items-service";

describe("open-items dueSlice", () => {
  it("parseOpenItemsDueSlice accepts valid values", () => {
    expect(parseOpenItemsDueSlice("due_today")).toBe("due_today");
    expect(parseOpenItemsDueSlice("overdue")).toBe("overdue");
    expect(parseOpenItemsDueSlice("due_soon")).toBe("due_soon");
    expect(parseOpenItemsDueSlice("not_due")).toBe("not_due");
    expect(parseOpenItemsDueSlice("no_due_date")).toBe("no_due_date");
    expect(parseOpenItemsDueSlice("invalid")).toBeUndefined();
    expect(parseOpenItemsDueSlice(undefined)).toBeUndefined();
  });

  it("dueDateInDueSoonWindow uses canonical due_date vs evaluationDate (FARW1)", () => {
    expect(dueDateInDueSoonWindow("2026-04-05", "2026-04-01", OPEN_ITEMS_DUE_SOON_DAYS)).toBe(true);
    expect(dueDateInDueSoonWindow("2026-04-10", "2026-04-01", OPEN_ITEMS_DUE_SOON_DAYS)).toBe(false);
    expect(dueDateInDueSoonWindow("2026-04-01", "2026-04-01", OPEN_ITEMS_DUE_SOON_DAYS)).toBe(false);
    expect(dueDateInDueSoonWindow(null, "2026-04-01", OPEN_ITEMS_DUE_SOON_DAYS)).toBe(false);
  });

  it("addUtcDaysToIsoDate advances calendar days in UTC", () => {
    expect(addUtcDaysToIsoDate("2026-04-01", 7)).toBe("2026-04-08");
  });
});
