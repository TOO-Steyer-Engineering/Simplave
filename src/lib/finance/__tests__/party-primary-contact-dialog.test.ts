import { describe, expect, it } from "vitest";
import { resolvePartyPrimaryContactDialog } from "../contact-book";

describe("resolvePartyPrimaryContactDialog", () => {
  it("opens edit mode with the existing customer contact instead of an empty create form", () => {
    const result = resolvePartyPrimaryContactDialog({
      partyType: "customer",
      partyId: "cust-1",
      partyName: "Nordbau GmbH",
      contact: {
        id: "contact-1",
        name: "Anna Müller",
        email: "anna@nordbau.example",
        phone: "+49 40 1234",
        website: "https://nordbau.example",
        role: "Einkauf",
      },
    });

    expect(result).toEqual({
      mode: "edit",
      contact: {
        id: "contact-1",
        partyType: "customer",
        partyId: "cust-1",
        partyName: "Nordbau GmbH",
        contactNumber: null,
        name: "Anna Müller",
        email: "anna@nordbau.example",
        phone: "+49 40 1234",
        website: "https://nordbau.example",
        role: "Einkauf",
        organization: null,
        notes: null,
        isPrimary: true,
      },
    });
  });

  it("opens persist/create mode when the party has no saved primary contact yet", () => {
    const result = resolvePartyPrimaryContactDialog({
      partyType: "vendor",
      partyId: "vend-1",
      partyName: "Stahlhandel",
      contact: null,
    });

    expect(result).toEqual({ mode: "persist" });
  });

  it("opens persist/create mode when the displayed contact has no id yet", () => {
    const result = resolvePartyPrimaryContactDialog({
      partyType: "customer",
      partyId: "cust-2",
      partyName: "Nordbau GmbH",
      contact: {
        name: "Nur Entwurf",
        email: "draft@example.com",
      },
    });

    expect(result).toEqual({ mode: "persist" });
  });
});
