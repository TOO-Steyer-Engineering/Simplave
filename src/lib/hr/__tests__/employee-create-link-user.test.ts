import { describe, expect, it } from "vitest";

import { withLinkedUserOnCreate } from "../employee-create-link-user";

describe("withLinkedUserOnCreate", () => {
  it("adds user_id and has_login when linking an access user", () => {
    expect(
      withLinkedUserOnCreate({ first_name: "Max", last_name: "Mustermann" }, "user-1"),
    ).toEqual({
      first_name: "Max",
      last_name: "Mustermann",
      user_id: "user-1",
      has_login: true,
    });
  });

  it("leaves the payload unchanged without a link user", () => {
    const payload = { first_name: "Max", last_name: "Mustermann" };
    expect(withLinkedUserOnCreate(payload, null)).toEqual(payload);
  });
});
