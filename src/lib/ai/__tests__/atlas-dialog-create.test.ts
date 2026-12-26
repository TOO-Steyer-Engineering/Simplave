import { describe, expect, it } from "vitest";

import { detectAtlasDialogCreate, atlasDialogCreateToAction } from "../atlas-dialog-create";

describe("detectAtlasDialogCreate", () => {
  it("erkennt Lead und Aufgabe anlegen", () => {
    expect(detectAtlasDialogCreate("Lead anlegen")?.dialogId).toBe("crm_lead_create");
    expect(detectAtlasDialogCreate("neuen Lead anlegen")?.dialogId).toBe("crm_lead_create");
    expect(detectAtlasDialogCreate("Aufgabe anlegen")?.dialogId).toBe("task_create");
    expect(detectAtlasDialogCreate("Mail schreiben")?.dialogId).toBe("mail_compose");
    expect(detectAtlasDialogCreate("Artikel anlegen")?.dialogId).toBe("inventory_article_create");
    expect(detectAtlasDialogCreate("Beleg scannen")?.dialogId).toBe("receipt_scan_open");
    expect(detectAtlasDialogCreate("PDF zusammenfassen")?.dialogId).toBe("document_summarize_open");
    expect(detectAtlasDialogCreate("Dokument verstehen")?.dialogId).toBe("document_summarize_open");
  });

  it("lässt How-to und reine Navigation durch", () => {
    expect(detectAtlasDialogCreate("wie lege ich einen Lead an?")).toBeNull();
    expect(detectAtlasDialogCreate("öffne leads")).toBeNull();
    expect(detectAtlasDialogCreate("zeig rechnung I-260813-14")).toBeNull();
  });

  it("baut einen open_dialog-Chip", () => {
    const hit = detectAtlasDialogCreate("Lead anlegen");
    expect(hit).not.toBeNull();
    const action = atlasDialogCreateToAction(hit!);
    expect(action.followUp.kind).toBe("open_dialog");
    expect(action.followUp.dialogId).toBe("crm_lead_create");
    expect(action.label).toBe("Lead anlegen");
  });
});
