import { beforeEach, describe, expect, it, vi } from "vitest";

const classifyMock = vi.fn();
vi.mock("@/lib/ai/atlas-intent-llm.server", () => ({
  classifyAtlasIntentWithLlm: (...args: unknown[]) => classifyMock(...args),
}));

import { resolveAtlasIntent, shouldCancelDocumentTask } from "@/lib/ai/atlas-intent-resolve.server";
import { classifyAtlasIntentHeuristic } from "@/lib/ai/atlas-intent-heuristic";

describe("resolveAtlasIntent — LLM primär (A2.2)", () => {
  beforeEach(() => classifyMock.mockReset());

  it("bestätigte Recherche (Heuristik 0.92) antwortet ohne LLM-Aufruf", async () => {
    const intent = await resolveAtlasIntent("offene mahnungen oder rechnungen");
    expect(intent.source).toBe("heuristic");
    expect(intent.kind).toBe("research");
    expect(classifyMock).not.toHaveBeenCalled();
  });

  it("umgangssprachliche Anfrage geht ans LLM und dessen Ergebnis gewinnt", async () => {
    classifyMock.mockResolvedValue({
      kind: "research", domains: ["dunning", "invoices"], confidence: 0.85, source: "llm",
    });
    const intent = await resolveAtlasIntent("kannst mal gucken wer noch zahlen muss");
    expect(classifyMock).toHaveBeenCalledOnce();
    expect(intent.source).toBe("llm");
    expect(intent.kind).toBe("research");
  });

  it("LLM offline/null → Heuristik-Fallback (Sicherheitsnetz)", async () => {
    classifyMock.mockResolvedValue(null);
    const intent = await resolveAtlasIntent("kannst mal gucken wer noch zahlen muss");
    expect(intent.source).toBe("heuristic");
  });

  it("LLM sagt general_chat, Heuristik hat konkreten Intent ≥ 0.8 → Heuristik gewinnt", async () => {
    classifyMock.mockResolvedValue({ kind: "llm", domains: [], confidence: 0.6, source: "llm" });
    const intent = await resolveAtlasIntent("Mahnung Stufe 2 für ACME vorbereiten");
    expect(intent.source).toBe("heuristic");
    expect(intent.kind).toBe("dunning_create");
  });

  it("Dokument-Task-Kurzschluss bleibt LLM-frei", async () => {
    const intent = await resolveAtlasIntent("Müller GmbH", { activeDocumentTask: true });
    expect(intent.kind).toBe("document_create");
    expect(classifyMock).not.toHaveBeenCalled();
  });

  it("A2.3: Heuristik-schwach (contact_lookup 0.4) + LLM allgemein → LLM gewinnt", async () => {
    // Arrange: LLM returns general_chat (kind: "llm")
    classifyMock.mockResolvedValue({
      kind: "llm", domains: [], confidence: 0.6, source: "llm",
    });

    // Assert premise: heuristic is weak and concrete
    const testInput = "telefon";
    const heuristic = classifyAtlasIntentHeuristic(testInput);
    expect(heuristic.kind).not.toBe("llm");
    expect(heuristic.kind).toBe("contact_lookup");
    expect(heuristic.confidence).toBeLessThan(0.8);
    expect(heuristic.confidence).toBe(0.4);

    // Act + Assert: LLM general_chat wins because heuristic < 0.8
    const intent = await resolveAtlasIntent(testInput);
    expect(classifyMock).toHaveBeenCalledOnce();
    expect(intent.source).toBe("llm");
    expect(intent.kind).toBe("llm");
  });
});

describe("shouldCancelDocumentTask wertet Intent aus", () => {
  it("bricht bei research-Intent ab", () => {
    expect(
      shouldCancelDocumentTask(
        { kind: "research", domains: ["invoices"], confidence: 0.9, source: "llm" },
        true,
        "welche rechnungen sind offen",
      ),
    ).toBe(true);
  });

  it("bricht bei navigation-Intent ab", () => {
    expect(
      shouldCancelDocumentTask(
        { kind: "navigation", domains: [], confidence: 0.85, source: "heuristic" },
        true,
        "wo stelle ich die sprache ein",
      ),
    ).toBe(true);
  });

  it("bricht nicht ab, wenn weiter document_create läuft", () => {
    expect(
      shouldCancelDocumentTask(
        { kind: "document_create", domains: [], confidence: 0.95, source: "heuristic" },
        true,
        "Müller GmbH",
      ),
    ).toBe(false);
  });

  it("bricht ohne aktiven Task nie ab", () => {
    expect(
      shouldCancelDocumentTask(
        { kind: "research", domains: ["dunning"], confidence: 0.9, source: "heuristic" },
        false,
        "offene mahnungen",
      ),
    ).toBe(false);
  });
});
