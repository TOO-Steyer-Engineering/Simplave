import { describe, expect, it } from "vitest";
import {
  buildOfficeNewHref,
  buildOfficeOpenHref,
  isMeaningfulOfficeRecentName,
  officeHrefWithFileName,
  parseOfficeSearchParams,
  resolveOfficeContentUrl,
  sanitizeOfficeReturnTo,
} from "../open-href";

describe("buildOfficeOpenHref", () => {
  it("baut eine Office-URL mit Quelle und Dateiname", () => {
    const href = buildOfficeOpenHref({
      source: "mail",
      id: "att-1",
      fileName: "Brief.docx",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    expect(href.startsWith("/dashboard/office?")).toBe(true);
    expect(href).toContain("src=mail");
    expect(href).toContain("id=att-1");
    expect(href).toContain("Brief.docx");
  });

  it("haengt from= nur fuer interne Dashboard-Ziele an", () => {
    const href = buildOfficeOpenHref({
      source: "mail",
      id: "att-1",
      returnTo: "/dashboard/mail?message=m1",
    });
    expect(href).toContain("from=");
    expect(href).toContain(encodeURIComponent("/dashboard/mail?message=m1"));

    const rejected = buildOfficeOpenHref({
      source: "mail",
      id: "att-1",
      returnTo: "https://evil.example/phish",
    });
    expect(rejected).not.toContain("from=");
  });
});

describe("buildOfficeNewHref", () => {
  it("legt ein neues Word-Dokument an", () => {
    expect(buildOfficeNewHref("word")).toBe("/dashboard/office?new=word");
  });

  it("legt kein neues PDF an", () => {
    const parsed = parseOfficeSearchParams(new URLSearchParams("new=pdf"));
    expect(parsed.create).toBeNull();
  });

  it("übernimmt den umbenannten Dateinamen für Neu", () => {
    const parsed = parseOfficeSearchParams(new URLSearchParams("new=word&n=Angebot.docx"));
    expect(parsed.create).toBe("word");
    expect(parsed.createFileName).toBe("Angebot.docx");
    expect(buildOfficeNewHref("word", "Angebot.docx")).toBe("/dashboard/office?new=word&n=Angebot.docx");
    expect(officeHrefWithFileName("/dashboard/office?new=word", "Angebot.docx")).toBe(
      "/dashboard/office?new=word&n=Angebot.docx",
    );
  });
});

describe("parseOfficeSearchParams + resolveOfficeContentUrl", () => {
  it("löst Mail-Anhänge auf die Inline-API auf", () => {
    const parsed = parseOfficeSearchParams(
      new URLSearchParams("src=mail&id=abc&n=a.pdf&m=application%2Fpdf"),
    );
    expect(parsed.create).toBeNull();
    expect(parsed.spec?.source).toBe("mail");
    expect(resolveOfficeContentUrl(parsed.spec!)).toBe("/api/mail/attachments/abc?inline=1");
  });

  it("löst Support-Anhänge auf die Download-API auf", () => {
    expect(
      resolveOfficeContentUrl({
        source: "support",
        id: "sup-1",
        fileName: "foto.png",
      }),
    ).toBe("/api/support/tickets/attachments/sup-1/download");
  });

  it("lehnt externe Signed URLs ab", () => {
    expect(
      resolveOfficeContentUrl({
        source: "url",
        contentUrl: "https://signed.example/file.pdf",
        fileName: "file.pdf",
      }),
    ).toBeNull();
  });

  it("lehnt protocol-relative und nicht allowlistete Pfade ab", () => {
    expect(
      resolveOfficeContentUrl({
        source: "url",
        contentUrl: "//evil.example/x",
      }),
    ).toBeNull();
    expect(
      resolveOfficeContentUrl({
        source: "url",
        contentUrl: "/api/other/secret",
      }),
    ).toBeNull();
  });

  it("löst Dokument-Anhänge über die Same-Origin-API auf", () => {
    expect(
      resolveOfficeContentUrl({
        source: "document",
        id: "file-1",
      }),
    ).toBe("/api/documents/attachments/file-1/file");
  });

  it("löst Qualifikationen über die Record-ID auf", () => {
    expect(
      resolveOfficeContentUrl({
        source: "qualification",
        id: "qual-1",
      }),
    ).toBe("/dashboard/hr/hr-plus-qualifications/download?id=qual-1");
  });
});

describe("sanitizeOfficeReturnTo", () => {
  it("erlaubt Dashboard-Pfade mit Query", () => {
    expect(sanitizeOfficeReturnTo("/dashboard/mail?message=abc")).toBe("/dashboard/mail?message=abc");
  });

  it("lehnt Open-Redirects ab", () => {
    expect(sanitizeOfficeReturnTo("//evil.example")).toBeNull();
    expect(sanitizeOfficeReturnTo("/login")).toBeNull();
    expect(sanitizeOfficeReturnTo("https://evil.example")).toBeNull();
  });
});

describe("isMeaningfulOfficeRecentName", () => {
  it("rejects blank and untitled names", () => {
    expect(isMeaningfulOfficeRecentName("")).toBe(false);
    expect(isMeaningfulOfficeRecentName("Unbenannt.docx")).toBe(false);
    expect(isMeaningfulOfficeRecentName("Brief.docx")).toBe(true);
  });
});
