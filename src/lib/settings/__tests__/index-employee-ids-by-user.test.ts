import { describe, expect, it } from "vitest";

import { indexEmployeeIdsByUserId } from "../index-employee-ids-by-user";

describe("indexEmployeeIdsByUserId", () => {
  it("maps user_id to employee id and skips unlinked rows", () => {
    const map = indexEmployeeIdsByUserId([
      { id: "emp-1", user_id: "u1" },
      { id: "emp-2", user_id: null },
      { id: "emp-3", user_id: "u3" },
    ]);

    expect(map.get("u1")).toBe("emp-1");
    expect(map.get("u3")).toBe("emp-3");
    expect(map.has("u2")).toBe(false);
  });
});
