import { describe, expect, it } from "vitest";

import { splitDisplayNameForEmployee } from "../split-display-name-for-employee";

describe("splitDisplayNameForEmployee", () => {
  it("splits a two-part display name into first and last name", () => {
    expect(splitDisplayNameForEmployee("Max Mustermann")).toEqual({
      first_name: "Max",
      last_name: "Mustermann",
    });
  });

  it("puts a single token into last name", () => {
    expect(splitDisplayNameForEmployee("Mustermann")).toEqual({
      first_name: "",
      last_name: "Mustermann",
    });
  });

  it("keeps extra given names in first_name", () => {
    expect(splitDisplayNameForEmployee("Anna Maria Becker")).toEqual({
      first_name: "Anna Maria",
      last_name: "Becker",
    });
  });
});
