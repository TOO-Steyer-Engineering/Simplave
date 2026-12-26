import { describe, expect, it } from "vitest";

import {
  classifyAtlasIntentHeuristic,
  isLikelyDocumentTaskTopicChange,
  shouldUseLlmIntentClassifier,
} from "../atlas-intent-heuristic";
import { mapLlmPayloadToIntent } from "../atlas-intent-map";
import { parseAtlasIntentFromLlm } from "../prompts/atlas-intent";

describe("atlas-intent", () => {
  it("flags ambiguous finance wording for LLM", () => {
    const intent = classifyAtlasIntentHeuristic("show open invoices and dunnings");
    expect(shouldUseLlmIntentClassifier("show open invoices and dunnings", intent)).toBe(true);
  });

  it("keeps high-confidence research on heuristic path", () => {
    const intent = classifyAtlasIntentHeuristic("offene mahnungen oder rechnungen");
    expect(intent.kind).toBe("research");
    expect(shouldUseLlmIntentClassifier("offene mahnungen oder rechnungen", intent)).toBe(false);
  });

  it("A2.2: navigation (0.85) läuft jetzt trotzdem durchs LLM (Gate-Umkehr)", () => {
    const intent = classifyAtlasIntentHeuristic("Wo stelle ich die Sprache ein?");
    expect(intent.kind).toBe("navigation");
    expect(intent.confidence).toBe(0.85);
    expect(shouldUseLlmIntentClassifier("Wo stelle ich die Sprache ein?", intent)).toBe(true);
  });

  it("A2.2: dunning_create (0.88) läuft jetzt trotzdem durchs LLM (Gate-Umkehr)", () => {
    const intent = classifyAtlasIntentHeuristic("Mahnung Stufe 2 für Test Kunde");
    expect(intent.kind).toBe("dunning_create");
    expect(intent.confidence).toBe(0.88);
    expect(shouldUseLlmIntentClassifier("Mahnung Stufe 2 für Test Kunde", intent)).toBe(true);
  });

  it("A2.3: contact_directory (≥0.9) bleibt LLM-frei (bindende Kante)", () => {
    const intent = classifyAtlasIntentHeuristic("welche firmen haben kontaktdaten");
    expect(intent.kind).toBe("contact_directory");
    expect(intent.confidence).toBe(0.9);
    expect(shouldUseLlmIntentClassifier("welche firmen haben kontaktdaten", intent)).toBe(false);
  });

  it("parses multilingual LLM JSON", () => {
    const payload = parseAtlasIntentFromLlm(
      '{"intent":"research","domains":["invoices","dunning"],"confidence":0.93}',
    );
    expect(payload?.intent).toBe("research");
    const mapped = mapLlmPayloadToIntent(payload!, "есть ли просроченные счета");
    expect(mapped.kind).toBe("research");
    expect(mapped.domains).toContain("invoices");
  });

  it("detects document task topic change", () => {
    expect(isLikelyDocumentTaskTopicChange("offene mahnungen oder rechnungen")).toBe(true);
    expect(isLikelyDocumentTaskTopicChange("Müller GmbH")).toBe(false);
    expect(isLikelyDocumentTaskTopicChange("ich möchte wissen ob rechnungen ausstehend sind")).toBe(
      true,
    );
  });
});

describe("parseAtlasIntentFromLlm Validierung (A2.1)", () => {
  it("liefert null, wenn intent fehlt oder kein String ist", () => {
    expect(parseAtlasIntentFromLlm('{"domains":["invoices"]}')).toBeNull();
    expect(parseAtlasIntentFromLlm('{"intent":42}')).toBeNull();
  });
  it("akzeptiert gültige Payloads weiterhin (auch mit Fence)", () => {
    expect(parseAtlasIntentFromLlm('```json\n{"intent":"research","domains":["dunning"]}\n```')).toEqual({
      intent: "research",
      domains: ["dunning"],
    });
  });
});

describe("credit_notes-Domäne im LLM-Mapping (A2.1)", () => {
  it("akzeptiert credit_notes als gültige LLM-Domäne", () => {
    const intent = mapLlmPayloadToIntent(
      { intent: "research", domains: ["credit_notes"], confidence: 0.9 },
      "welche gutschriften ham wir",
    );
    expect(intent.kind).toBe("research");
    expect(intent.domains).toContain("credit_notes");
  });
});

describe("files-Domäne im LLM-Mapping", () => {
  it("akzeptiert files als gültige LLM-Domäne", () => {
    const intent = mapLlmPayloadToIntent(
      { intent: "research", domains: ["files"], confidence: 0.9 },
      "wer sieht meine freigaben",
    );
    expect(intent.kind).toBe("research");
    expect(intent.domains).toContain("files");
  });
});
