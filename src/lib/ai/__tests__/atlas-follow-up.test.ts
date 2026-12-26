import { describe, expect, it } from "vitest";

import {
  appendFollowUpPrompt,
  dunningRowToFollowUp,
  dunningRowsToBriefingActions,
  followUpRequiresAiDrafting,
  followUpToSyntheticMessage,
  isAtlasAffirmation,
  isAtlasRejection,
  parseNumberedBriefingItems,
  parseNumberedListReference,
  parseFollowUpFromAssistantText,
  resolveNumberedFollowUp,
  resolvePendingFollowUp,
} from "../atlas-follow-up";
import type { DunningQueueCustomerRow } from "../dunning-queue-briefing";

const sampleRow: DunningQueueCustomerRow = {
  customerId: "c-1",
  customerName: "Müller GmbH",
  maxDaysOverdue: 47,
  invoiceCount: 2,
  sumOpenCents: 425_000,
  currencyCode: "EUR",
  priorityBand: "high",
  sentDunningCount: 2,
  maxSentDunningLevel: 2,
  suggestedNextLevel: 3,
  invoiceNumbers: ["RE-001"],
};

describe("atlas-follow-up", () => {
  it("detects affirmations and rejections", () => {
    expect(isAtlasAffirmation("Ja")).toBe(true);
    expect(isAtlasAffirmation("ja bitte")).toBe(true);
    expect(isAtlasAffirmation("gerne!")).toBe(true);
    expect(isAtlasAffirmation("nein")).toBe(false);
    expect(isAtlasRejection("nein")).toBe(true);
    expect(isAtlasRejection("lieber nicht")).toBe(true);
  });

  it("builds dunning follow-up from queue row", () => {
    const fu = dunningRowToFollowUp(sampleRow);
    expect(fu.kind).toBe("dunning_create");
    expect(fu.customerName).toBe("Müller GmbH");
    expect(fu.dunningLevel).toBe(3);
    expect(followUpToSyntheticMessage(fu)).toBe("Mahnung Stufe 3 für Müller GmbH");
  });

  it("parses follow-up from assistant briefing text", () => {
    const text =
      "Soll ich für **Müller GmbH** eine Mahnung Stufe 3 verfassen und die E-Mail vorbereiten?";
    const parsed = parseFollowUpFromAssistantText(text);
    expect(parsed?.customerName).toBe("Müller GmbH");
    expect(parsed?.dunningLevel).toBe(3);
  });

  it("resolves stored follow-up over parsed text", () => {
    const stored = dunningRowToFollowUp(sampleRow);
    expect(resolvePendingFollowUp(stored, "other text")).toBe(stored);
    expect(
      resolvePendingFollowUp(null, "Soll ich für **X** eine Mahnung Stufe 2 verfassen")?.customerName,
    ).toBe("X");
  });

  it("appends ja prompt when missing", () => {
    const fu = dunningRowToFollowUp(sampleRow);
    const out = appendFollowUpPrompt("Briefing", fu);
    expect(out).toContain("antworten Sie mit **Ja**");
  });

  it("parses numbered list references", () => {
    expect(parseNumberedListReference("schreibe mir eine mail zu 1")).toBe(1);
    expect(parseNumberedListReference("Mahnung für Nr. 2")).toBe(2);
  });

  it("resolves numbered follow-up from briefing", () => {
    const briefing = [
      "Vollständige Warteschlange:",
      "1. **Müller GmbH** — Priorität hoch",
      "   Nächster Schritt: Stufe 3 (letzte Mahnung)",
      "2. **Nordbau AG** — Priorität mittel",
    ].join("\n");
    const items = parseNumberedBriefingItems(briefing);
    expect(items[0]?.customerName).toBe("Müller GmbH");
    expect(items[0]?.dunningLevel).toBe(3);

    const followUp = resolveNumberedFollowUp("schreibe mir eine mail zu 1", briefing);
    expect(followUp?.customerName).toBe("Müller GmbH");
    expect(followUp?.dunningLevel).toBe(3);
  });

  it("parses pipe-formatted dunning briefing lines", () => {
    const briefing = [
      "MAHN-WARTESCHLANGE (Stand 2026-07-22, 2 Kunden):",
      "",
      "1. Schmidt & Partner Architekten | Priorität hoch | 112d überfällig | nächste Stufe: 3 | RE: RE-001",
      "",
      "2. Nordbau AG | Priorität hoch | 30d überfällig | nächste Stufe: 2 | RE: RE-002",
    ].join("\n");
    const items = parseNumberedBriefingItems(briefing);
    expect(items).toHaveLength(2);
    expect(items[0]?.customerName).toBe("Schmidt & Partner Architekten");
    expect(items[0]?.dunningLevel).toBe(3);
  });

  it("builds briefing actions from dunning rows", () => {
    const actions = dunningRowsToBriefingActions([sampleRow]);
    expect(actions[0]?.label).toContain("Müller GmbH");
    expect(actions[0]?.followUp.dunningLevel).toBe(3);
  });

  it("document_create ohne Kundenname ergibt generischen Erstell-Befehl (AS1.4)", () => {
    expect(
      followUpToSyntheticMessage({ kind: "document_create", label: "Gutschrift anlegen", documentType: "credit_note" }),
    ).toBe("Erstelle Gutschrift");
  });

  it("document_create mit Projektname setzt den Document-Task auf das Projekt", () => {
    expect(
      followUpToSyntheticMessage({
        kind: "document_create",
        label: "Angebot aus Projekt",
        documentType: "offer",
        projectName: "Hallenbau Nord",
      }),
    ).toBe("Erstelle Angebot für Projekt Hallenbau Nord");
  });

  // Ein Mandant mit ai_assist_mode='forbidden' darf keine Aktion angeboten
  // bekommen, die serverseitig zwingend am Entwurfs-Gate scheitert.
  describe("followUpRequiresAiDrafting", () => {
    it("Entwurfs-Aktionen brauchen den KI-Entwurfsmodus", () => {
      expect(followUpRequiresAiDrafting("dunning_create")).toBe(true);
      expect(followUpRequiresAiDrafting("document_send")).toBe(true);
      expect(followUpRequiresAiDrafting("document_create")).toBe(true);
    });

    it("open_dialog ist ein reiner UI-Deep-Link und braucht die KI nicht", () => {
      expect(followUpRequiresAiDrafting("open_dialog")).toBe(false);
      expect(followUpRequiresAiDrafting("navigate")).toBe(false);
    });
  });
});
