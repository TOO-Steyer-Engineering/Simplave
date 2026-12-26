import { describe, expect, it } from "vitest";
import {
  checkAttachment,
  NOTES_ALLOWED_ATTACHMENT_TYPES,
  resolveNoteAttachmentDelivery,
} from "@/lib/notes/attachment-rules";
import { NOTES_ATTACHMENT_MAX_BYTES, NOTES_ATTACHMENT_MAX_COUNT } from "@/lib/notes/types";

const base = { sizeBytes: 1024, mimeType: "application/pdf", existingCount: 0 };

describe("checkAttachment", () => {
  it("laesst eine gewoehnliche PDF durch", () => {
    expect(checkAttachment(base)).toEqual({ ok: true });
  });

  it("weist zu grosse Dateien ab", () => {
    expect(checkAttachment({ ...base, sizeBytes: NOTES_ATTACHMENT_MAX_BYTES + 1 })).toEqual({
      ok: false,
      reason: "too_large",
    });
  });

  it("erlaubt genau die Grenzgroesse", () => {
    expect(checkAttachment({ ...base, sizeBytes: NOTES_ATTACHMENT_MAX_BYTES })).toEqual({ ok: true });
  });

  it("weist ab, wenn die Notiz voll ist", () => {
    expect(checkAttachment({ ...base, existingCount: NOTES_ATTACHMENT_MAX_COUNT })).toEqual({
      ok: false,
      reason: "too_many",
    });
  });

  it("weist ausfuehrbare Dateitypen ab", () => {
    expect(checkAttachment({ ...base, mimeType: "application/x-msdownload" })).toEqual({
      ok: false,
      reason: "type_not_allowed",
    });
  });

  it("erlaubt Bilder, weil sie auch im Text eingebettet werden", () => {
    expect(checkAttachment({ ...base, mimeType: "image/png" })).toEqual({ ok: true });
  });

  it("nennt bei mehreren Verstaendnissen zuerst die volle Notiz (Reihenfolge der Pruefungen)", () => {
    expect(
      checkAttachment({
        sizeBytes: NOTES_ATTACHMENT_MAX_BYTES + 1,
        mimeType: "application/x-msdownload",
        existingCount: NOTES_ATTACHMENT_MAX_COUNT,
      }),
    ).toEqual({ ok: false, reason: "too_many" });
  });
});

describe("resolveNoteAttachmentDelivery: Klemme gegen gespeichertes XSS ueber mime_type (Fix-Runde 1)", () => {
  it("gibt einen erlaubten Typ unveraendert durch", () => {
    expect(resolveNoteAttachmentDelivery("application/pdf")).toEqual({
      contentType: "application/pdf",
      disposition: "inline",
    });
  });

  it("klemmt einen nicht erlaubten Typ auf application/octet-stream -- der eigentliche Exploit-Pfad", () => {
    // Genau der Angriff aus dem Review: mime_type wird nach dem Hochladen
    // direkt per PostgREST auf "text/html" umgebogen. Ohne diese Klemme
    // haette die Route den Wert unveraendert in den Content-Type-Header
    // uebernommen und "inline" ausgeliefert -- gespeichertes XSS.
    expect(resolveNoteAttachmentDelivery("text/html")).toEqual({
      contentType: "application/octet-stream",
      disposition: "attachment",
    });
  });

  it("klemmt einen leeren/fehlenden Wert ebenfalls", () => {
    expect(resolveNoteAttachmentDelivery("")).toEqual({
      contentType: "application/octet-stream",
      disposition: "attachment",
    });
  });

  it("liefert Bilder und PDF inline aus", () => {
    for (const mimeType of ["application/pdf", "image/jpeg", "image/png", "image/gif", "image/webp"]) {
      expect(resolveNoteAttachmentDelivery(mimeType).disposition).toBe("inline");
    }
  });

  it("liefert Office-Dokumente, CSV und Klartext als attachment aus -- kein inline+text/plain trotz korrektem Content-Type", () => {
    for (const mimeType of [
      "text/plain",
      "text/csv",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ]) {
      const result = resolveNoteAttachmentDelivery(mimeType);
      expect(result.contentType).toBe(mimeType);
      expect(result.disposition).toBe("attachment");
    }
  });

  it("jeder erlaubte Typ bekommt eine definierte inline/attachment-Antwort (keine Luecke in der Fallunterscheidung)", () => {
    for (const mimeType of NOTES_ALLOWED_ATTACHMENT_TYPES) {
      const result = resolveNoteAttachmentDelivery(mimeType);
      expect(["inline", "attachment"]).toContain(result.disposition);
      expect(result.contentType).toBe(mimeType);
    }
  });
});
