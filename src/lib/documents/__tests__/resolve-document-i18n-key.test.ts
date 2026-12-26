import { describe, expect, it } from "vitest";
import de from "@/i18n/messages/de";
import { createTranslator } from "@/i18n/server";
import { resolveDocumentI18nKey } from "../resolve-document-i18n-key";

const t = createTranslator(de);

describe("resolveDocumentI18nKey", () => {
  it("resolves keys that live under common.*", () => {
    expect(resolveDocumentI18nKey(t, "attachmentRequirements.deliveryProofRequired")).toBe(
      "Liefernachweis erforderlich",
    );
    expect(resolveDocumentI18nKey(t, "complianceRules.attachmentCategoryValid")).toBe(
      "Gültige Anhang-Kategorie",
    );
    expect(resolveDocumentI18nKey(t, "complianceRules.snapshotRequired")).toBe("Snapshot erforderlich");
    expect(resolveDocumentI18nKey(t, "complianceRules.signatureRequired")).toBe("Signatur erforderlich");
    expect(resolveDocumentI18nKey(t, "complianceRules.transitionLegal")).toBe("Statuswechsel erlaubt");
    expect(resolveDocumentI18nKey(t, "documentAuditTrace.domainPassed")).toBe("Domäne bestanden");
    expect(resolveDocumentI18nKey(t, "complianceRules.status.active")).toBe("Aktiv");
    expect(resolveDocumentI18nKey(t, "complianceRules.status.notApplicable")).toBe("Nicht zutreffend");
    expect(resolveDocumentI18nKey(t, "complianceDomains.attachment")).toBe("Anhänge");
  });

  it("resolves keys that live at the message root", () => {
    expect(resolveDocumentI18nKey(t, "documentTimeline.chainReady")).toBe("Dokumentkette bereit");
    expect(resolveDocumentI18nKey(t, "documentNotifications.trigger.status_changed")).toBe(
      "Status geändert",
    );
    expect(resolveDocumentI18nKey(t, "documentProvenance.documentType")).toBe("Dokumenttyp");
    expect(resolveDocumentI18nKey(t, "documentFollowUps.uploadMissingAttachment")).toBe(
      "Fehlenden Anhang hochladen",
    );
  });

  it("keeps already-prefixed common.* keys working", () => {
    expect(resolveDocumentI18nKey(t, "common.attachmentRequirements.deliveryProofRequired")).toBe(
      "Liefernachweis erforderlich",
    );
  });

  it("returns the original key when nothing matches", () => {
    expect(resolveDocumentI18nKey(t, "does.not.exist")).toBe("does.not.exist");
  });
});
