import { describe, expect, it } from "vitest";
import { SIGNATURE_MARKER_ATTR } from "@/lib/mail/signature-render";
import type { SignatureContext } from "@/lib/mail/signature-placeholders";
import { buildSignaturePlaceholders } from "@/lib/mail/signature-placeholders";
import {
  applyMailboxIdentity,
  formatMailAccountOptionLabel,
  isMailboxSignatureKind,
  mailboxSignatureDisplayName,
  mailboxSignatureEditTarget,
  mailboxSignatureRenderMode,
  replaceSignatureBlock,
  resolveMailboxSignatureSource,
} from "@/lib/mail/mailbox-signature";

function ctx(): SignatureContext {
  return {
    profile: { displayName: "Max Mustermann", email: "max@mustermann.example", avatarUrl: "https://x/a.png" },
    employee: { firstName: "Max", lastName: "Mustermann", jobTitle: "Geschaeftsfuehrung", phone: "111" },
    departmentName: "Office",
    overrides: { jobTitle: "GF", department: null, phone: null, mobile: "222" },
    company: { name: "Mustermann", legalForm: "", street: "", zip: "", city: "", country: "", register: "", registrationNo: "", vatId: "", businessId: "" },
    brand: { logoUrl: null, primaryColor: null },
  };
}

describe("isMailboxSignatureKind", () => {
  it("gilt fuer shared und team, nicht fuer personal", () => {
    expect(isMailboxSignatureKind("shared")).toBe(true);
    expect(isMailboxSignatureKind("team")).toBe(true);
    expect(isMailboxSignatureKind("personal")).toBe(false);
  });
});

describe("mailboxSignatureDisplayName", () => {
  it("nimmt display_name, sonst Local-Part", () => {
    expect(
      mailboxSignatureDisplayName({ display_name: "Office", email_address: "office@x.test" }),
    ).toBe("Office");
    expect(
      mailboxSignatureDisplayName({ display_name: "  ", email_address: "office@x.test" }),
    ).toBe("office");
  });
});

describe("formatMailAccountOptionLabel", () => {
  it("zeigt Anzeigename und Adresse, ohne die Adresse zu verdoppeln", () => {
    expect(
      formatMailAccountOptionLabel({
        display_name: "Max Mustermann",
        email_address: "max@example.com",
      }),
    ).toBe("Max Mustermann — max@example.com");
    expect(
      formatMailAccountOptionLabel({
        display_name: "max@example.com",
        email_address: "max@example.com",
      }),
    ).toBe("max@example.com");
    expect(
      formatMailAccountOptionLabel({
        display_name: "  ",
        email_address: "max@example.com",
      }),
    ).toBe("max@example.com");
    expect(
      formatMailAccountOptionLabel({
        display_name: undefined as unknown as string,
        email_address: "a@b.test",
      }),
    ).toBe("a@b.test");
  });
});

describe("applyMailboxIdentity", () => {
  it("setzt Name/E-Mail vom Postfach und leert HR-Felder", () => {
    const next = applyMailboxIdentity(ctx(), {
      display_name: "Office",
      email_address: "office@mustermann.example",
    });
    const p = buildSignaturePlaceholders(next);
    expect(p["user.name"]).toBe("Office");
    expect(p["user.email"]).toBe("office@mustermann.example");
    expect(p["user.jobTitle"]).toBe("");
    expect(p["user.phone"]).toBe("");
    expect(p["user.avatarUrl"]).toBe("");
    expect(p["company.name"]).toBe("Mustermann");
  });
});

describe("resolveMailboxSignatureSource", () => {
  it("laesst persoenliche Konten auf dem User-Pfad", () => {
    expect(
      resolveMailboxSignatureSource({
        kind: "personal",
        signatureHtml: "<p>Altbestand</p>",
        companyTemplateHtml: "<p>{{user.name}}</p>",
      }),
    ).toEqual({ mode: "user" });
  });

  it("nimmt Firmenvorlage ohne Override", () => {
    expect(
      resolveMailboxSignatureSource({
        kind: "shared",
        signatureHtml: null,
        companyTemplateHtml: "<p>{{user.name}}</p>",
      }),
    ).toEqual({
      mode: "mailbox",
      templateHtml: "<p>{{user.name}}</p>",
      contentHtml: null,
      hasOverride: false,
    });
  });

  it("behaelt die Firmenvorlage und behandelt Override als Zusatz", () => {
    expect(
      resolveMailboxSignatureSource({
        kind: "team",
        signatureHtml: "  <p>Office-Zusatz</p>  ",
        companyTemplateHtml: "<p>{{user.name}}</p>",
      }),
    ).toEqual({
      mode: "mailbox",
      templateHtml: "<p>{{user.name}}</p>",
      contentHtml: "<p>Office-Zusatz</p>",
      hasOverride: true,
    });
  });
});

describe("mailboxSignatureRenderMode", () => {
  it("nimmt bei persoenlichem Konto den gematchten Postfach-Inhaber, nicht den Betrachter", () => {
    expect(
      mailboxSignatureRenderMode({
        kind: "personal",
        matchedOwnerId: "erika",
      }),
    ).toEqual({ mode: "user", userId: "erika" });
  });

  it("nutzt Postfach-Identitaet wenn persoenlich niemandem zugeordnet ist", () => {
    expect(
      mailboxSignatureRenderMode({
        kind: "personal",
        matchedOwnerId: null,
      }),
    ).toEqual({ mode: "mailbox" });
  });

  it("bleibt bei team und shared auf der Postfach-Identitaet", () => {
    expect(
      mailboxSignatureRenderMode({ kind: "team", matchedOwnerId: "erika" }),
    ).toEqual({ mode: "mailbox" });
    expect(
      mailboxSignatureRenderMode({ kind: "shared", matchedOwnerId: null }),
    ).toEqual({ mode: "mailbox" });
  });
});

describe("mailboxSignatureEditTarget", () => {
  it("oeffnet den Editor nur fuer das eigene persoenliche Konto", () => {
    expect(
      mailboxSignatureEditTarget(
        { kind: "personal", created_by: "u1", use_role: "owner" },
        "u1",
        false,
      ),
    ).toBe("editor");
    expect(
      mailboxSignatureEditTarget(
        { kind: "personal", created_by: "other", use_role: "owner" },
        "u1",
        false,
      ),
    ).toBe("editor");
    expect(
      mailboxSignatureEditTarget(
        { kind: "personal", created_by: "other", use_role: "member" },
        "u1",
        true,
      ),
    ).toBe(null);
  });

  it("oeffnet das Sheet nur bei shared/team und mail.manage", () => {
    expect(
      mailboxSignatureEditTarget(
        { kind: "shared", created_by: null, use_role: "member" },
        "u1",
        true,
      ),
    ).toBe("sheet");
    expect(
      mailboxSignatureEditTarget(
        { kind: "team", created_by: null, use_role: "member" },
        "u1",
        true,
      ),
    ).toBe("sheet");
    expect(
      mailboxSignatureEditTarget(
        { kind: "shared", created_by: null, use_role: "member" },
        "u1",
        false,
      ),
    ).toBe(null);
  });
});

describe("replaceSignatureBlock", () => {
  const oldSig = `<div ${SIGNATURE_MARKER_ATTR}="1"><p>Max</p></div>`;
  const newSig = `<div ${SIGNATURE_MARKER_ATTR}="1"><p>Office</p></div>`;

  it("haengt an, wenn kein Marker da ist", () => {
    expect(replaceSignatureBlock("<p>Body</p>", newSig)).toBe(`<p>Body</p>${newSig}`);
  });

  it("ersetzt den vorhandenen Marker-Block inklusive innerer divs", () => {
    const html = `<p>Body</p>${oldSig.replace("<p>Max</p>", "<div><p>Max</p></div>")}<blockquote>Zitat</blockquote>`;
    const out = replaceSignatureBlock(html, newSig);
    expect(out).toContain("Office");
    expect(out).not.toContain("Max");
    expect(out).toContain("Zitat");
    expect(out.match(new RegExp(SIGNATURE_MARKER_ATTR, "g")) ?? []).toHaveLength(1);
  });

  it("entfernt den Block, wenn die neue Signatur leer ist", () => {
    expect(replaceSignatureBlock(`<p>Body</p>${oldSig}`, "")).toBe("<p>Body</p>");
  });

  it("haengt an, wenn der Marker-Block nicht geschlossen ist", () => {
    const unclosed = `<div ${SIGNATURE_MARKER_ATTR}="1"><p>Max</p>`;
    const html = `<p>Body</p>${unclosed}`;
    const out = replaceSignatureBlock(html, newSig);
    expect(out).toBe(`<p>Body</p>${unclosed}${newSig}`);
    expect(out).toContain("Body");
    expect(out).toContain("Max");
    expect(out).toContain("Office");
    expect(out.match(new RegExp(SIGNATURE_MARKER_ATTR, "g")) ?? []).toHaveLength(2);
  });
});
