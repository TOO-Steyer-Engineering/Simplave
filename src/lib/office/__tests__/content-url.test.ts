import { describe, expect, it } from "vitest";
import {
  isAllowedOfficeContentUrl,
  stripDisallowedOfficeQuery,
} from "../content-url";
import { buildOfficeOpenHref } from "../open-href";

describe("isAllowedOfficeContentUrl", () => {
  it("erlaubt nur interne Office-Quellen", () => {
    expect(isAllowedOfficeContentUrl("/api/mail/attachments/1?inline=1")).toBe(true);
    expect(isAllowedOfficeContentUrl("/api/notes/attachments/1")).toBe(true);
    expect(isAllowedOfficeContentUrl("/dashboard/finance/invoices/x/export.pdf")).toBe(true);
    expect(isAllowedOfficeContentUrl("/api/files/download?driveId=a&path=Brief.docx")).toBe(true);
    expect(
      isAllowedOfficeContentUrl("/api/files/cases/download?entityKind=order&entityId=1&path=x.xlsx"),
    ).toBe(true);
  });

  it("blockt Open-Redirect- und Cookie-Fetch-Tricks", () => {
    expect(isAllowedOfficeContentUrl("//evil.test/x")).toBe(false);
    expect(isAllowedOfficeContentUrl("https://signed.example/a")).toBe(false);
    expect(isAllowedOfficeContentUrl("/%2f%2fevil.test")).toBe(false);
    expect(isAllowedOfficeContentUrl("/api/runtime/schema-status")).toBe(false);
  });
});

describe("buildOfficeOpenHref", () => {
  it("schreibt keine Signed URL in die Query", () => {
    const href = buildOfficeOpenHref({
      source: "url",
      contentUrl: "https://signed.example/secret.pdf",
      fileName: "secret.pdf",
    });
    expect(href).not.toContain("u=");
    expect(href).not.toContain("signed.example");
  });
});

describe("stripDisallowedOfficeQuery", () => {
  it("entfernt u= mit externer URL", () => {
    expect(stripDisallowedOfficeQuery("/dashboard/office?src=url&u=https://x/y")).toBe(
      "/dashboard/office?src=url",
    );
  });
});
