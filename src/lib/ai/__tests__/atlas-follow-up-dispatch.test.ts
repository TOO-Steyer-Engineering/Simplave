import { describe, expect, it } from "vitest";
import {
  mergeAtlasDialogPrefill,
  nextLastEntityLabel,
  resolveFollowUpDispatch,
} from "@/lib/ai/atlas-follow-up-dispatch";
import type { AtlasFollowUpContext } from "@/lib/ai/atlas-follow-up";

describe("resolveFollowUpDispatch", () => {
  it("mappt dunning_create auf dunning-Dispatch mit synthetischer Nachricht", () => {
    const followUp: AtlasFollowUpContext = {
      kind: "dunning_create",
      label: "Mahnung Stufe 2 für Müller GmbH",
      customerName: "Müller GmbH",
      customerId: "c-1",
      dunningLevel: 2,
    };
    expect(resolveFollowUpDispatch(followUp)).toEqual({
      type: "dunning",
      syntheticMessage: "Mahnung Stufe 2 für Müller GmbH",
      intent: { kind: "create", customerName: "Müller GmbH", customerId: "c-1", level: 2 },
    });
  });

  it("liefert null für dunning_create ohne Kundenname (Guard wie bisher)", () => {
    expect(
      resolveFollowUpDispatch({ kind: "dunning_create", label: "x", dunningLevel: 1 }),
    ).toBeNull();
  });

  it("mappt document_send (invoice) auf document_send-Dispatch", () => {
    const followUp: AtlasFollowUpContext = {
      kind: "document_send",
      label: "Zahlungserinnerung für RE-100",
      customerName: "Müller GmbH",
      customerId: "c-1",
      documentType: "invoice",
      documentId: "d-1",
      documentNumber: "RE-100",
    };
    expect(resolveFollowUpDispatch(followUp)).toEqual({
      type: "document_send",
      syntheticMessage: "Zahlungserinnerung für RE-100 an Müller GmbH",
      intent: {
        customerId: "c-1",
        customerName: "Müller GmbH",
        documentType: "invoice",
        documentId: "d-1",
        documentNumber: "RE-100",
      },
    });
  });

  it("liefert null für document_send ohne documentId (Guard wie bisher)", () => {
    expect(
      resolveFollowUpDispatch({
        kind: "document_send",
        label: "x",
        customerId: "c-1",
        customerName: "K",
        documentType: "invoice",
      }),
    ).toBeNull();
  });

  it("liefert null für document_send mit heute nicht unterstütztem Typ credit_note", () => {
    expect(
      resolveFollowUpDispatch({
        kind: "document_send",
        label: "x",
        customerId: "c-1",
        customerName: "K",
        documentType: "credit_note",
        documentId: "d-1",
      }),
    ).toBeNull();
  });

  it("liefert null für document_create (Button-Pfad heute ohne Handler)", () => {
    expect(
      resolveFollowUpDispatch({
        kind: "document_create",
        label: "x",
        customerName: "K",
        documentType: "offer",
      }),
    ).toBeNull();
  });

  it("mappt document_send (order) auf document_send-Dispatch (AS1.3)", () => {
    const dispatch = resolveFollowUpDispatch({
      kind: "document_send",
      label: "Auftragsbestätigung AU-1 senden",
      customerName: "Müller GmbH",
      customerId: "c-1",
      documentType: "order",
      documentId: "o-1",
      documentNumber: "AU-1",
    });
    expect(dispatch?.type).toBe("document_send");
    expect(dispatch?.type === "document_send" ? dispatch.intent.documentType : null).toBe("order");
  });

  it("mappt open_dialog auf open_dialog-Dispatch ohne synthetische Nachricht (AS1.5)", () => {
    expect(
      resolveFollowUpDispatch({
        kind: "open_dialog",
        label: "Aufgabe anlegen",
        dialogId: "task_create",
        dialogPrefill: { title: "Zahlung Müller nachfassen" },
      }),
    ).toEqual({
      type: "open_dialog",
      dialogId: "task_create",
      prefill: { title: "Zahlung Müller nachfassen" },
    });
  });

  it("liefert null für open_dialog ohne dialogId", () => {
    expect(resolveFollowUpDispatch({ kind: "open_dialog", label: "x" })).toBeNull();
  });

  it("mappt navigate auf navigate-Dispatch mit Pfad", () => {
    expect(
      resolveFollowUpDispatch({
        kind: "navigate",
        label: "CRM — Leads",
        path: "/dashboard/crm/leads",
      }),
    ).toEqual({
      type: "navigate",
      path: "/dashboard/crm/leads",
    });
  });

  it("liefert null für navigate ohne Pfad", () => {
    expect(resolveFollowUpDispatch({ kind: "navigate", label: "x" })).toBeNull();
  });

  it("füllt Lead-Firma aus letzter Entität, überschreibt kein explizites Prefill", () => {
    expect(
      mergeAtlasDialogPrefill("crm_lead_create", {}, "Nordbau GmbH"),
    ).toEqual({ company: "Nordbau GmbH" });
    expect(
      mergeAtlasDialogPrefill("crm_lead_create", { company: "Andere" }, "Nordbau GmbH"),
    ).toEqual({ company: "Andere" });
    expect(mergeAtlasDialogPrefill("note_create", {}, "Nordbau GmbH")).toEqual({});
  });

  it("merkt nur echte Entitäten, nicht Dialog-Aktionsnamen", () => {
    expect(
      nextLastEntityLabel({ kind: "navigate", label: "Müller GmbH" }, null),
    ).toBe("Müller GmbH");
    expect(
      nextLastEntityLabel({ kind: "open_dialog", label: "Lead anlegen" }, "Müller GmbH"),
    ).toBe("Müller GmbH");
    expect(
      nextLastEntityLabel({ kind: "dunning_create", customerName: "Nordbau", label: "Mahnung" }, null),
    ).toBe("Nordbau");
  });

  it("mappt open_dialog ohne dialogPrefill auf prefill {} (Zusatz-Test AS1-Review)", () => {
    expect(
      resolveFollowUpDispatch({
        kind: "open_dialog",
        label: "Aufgabe anlegen",
        dialogId: "task_create",
      }),
    ).toEqual({
      type: "open_dialog",
      dialogId: "task_create",
      prefill: {},
    });
  });
});
