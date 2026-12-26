import { describe, expect, it } from "vitest";

import de from "@/i18n/messages/de";
import en from "@/i18n/messages/en";
import { createTranslator, type Messages } from "@/i18n/server";

import { employeeDetailHref } from "@/lib/hr/employee-detail-href";
import { Routes } from "@/lib/routes";

import { hrAuditEntryHref, hrAuditFieldLabel } from "../audit-field-label";

const deT = createTranslator(de as Messages);
const enT = createTranslator(en as Messages);

describe("hrAuditFieldLabel", () => {
  it("zeigt document_created als Klartext statt als Rohschlüssel", () => {
    expect(hrAuditFieldLabel("document_created", deT)).toBe("Dokument erstellt");
    expect(hrAuditFieldLabel("document_created", enT)).toBe("Document created");
  });

  it("übersetzt weitere Audit-Ereignisse", () => {
    expect(hrAuditFieldLabel("document_deleted", deT)).toBe("Dokument gelöscht");
    expect(hrAuditFieldLabel("employment_created", deT)).toBe("Beschäftigung erstellt");
    expect(hrAuditFieldLabel("first_name", deT)).toBe("Vorname");
  });

  it("gibt unbekannte Feldnamen unverändert zurück", () => {
    expect(hrAuditFieldLabel("not_a_real_field", deT)).toBe("not_a_real_field");
  });

  it("ersetzt leere Werte durch einen Gedankenstrich", () => {
    expect(hrAuditFieldLabel(null, deT)).toBe("—");
    expect(hrAuditFieldLabel("", deT)).toBe("—");
  });
});

describe("hrAuditEntryHref", () => {
  it("führt Dokument-Ereignisse zur Mitarbeiter-Dokumentenakte", () => {
    expect(hrAuditEntryHref("document", "emp-1")).toBe(employeeDetailHref("emp-1", "documents"));
  });

  it("fällt ohne entity_id auf die Audit-Liste zurück", () => {
    expect(hrAuditEntryHref("document", null)).toBe(Routes.hr.audit);
  });
});
