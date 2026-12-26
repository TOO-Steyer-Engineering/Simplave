import { describe, expect, it } from "vitest";

import { sidebarUserDisplayName } from "../sidebar-user-display-name";

describe("sidebarUserDisplayName", () => {
  it("setzt Vor- und Nachname zusammen und ignoriert die E-Mail", () => {
    expect(
      sidebarUserDisplayName({
        firstName: "Max",
        lastName: "Mustermann",
        displayName: "Max",
        email: "max@example.com",
      }),
    ).toBe("Max Mustermann");
  });

  it("nimmt den Profil-Anzeigenamen wenn kein Mitarbeitername da ist", () => {
    expect(
      sidebarUserDisplayName({
        firstName: null,
        lastName: null,
        displayName: "Max Mustermann",
        email: "max@example.com",
      }),
    ).toBe("Max Mustermann");
  });

  it("fällt auf den lokalen E-Mail-Teil zurück", () => {
    expect(
      sidebarUserDisplayName({
        firstName: " ",
        lastName: null,
        displayName: "",
        email: "max@example.com",
      }),
    ).toBe("max");
  });
});
