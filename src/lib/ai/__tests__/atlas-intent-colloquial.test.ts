import { describe, expect, it } from "vitest";
import {
  classifyAtlasIntentHeuristic,
  shouldUseLlmIntentClassifier,
} from "@/lib/ai/atlas-intent-heuristic";

/**
 * A2-Akzeptanz (CPU-Spec §A2): umgangssprachliche/flektierte deutsche Sätze.
 * Jeder Satz muss entweder heuristisch KORREKT klassifiziert werden (kind stimmt)
 * oder das LLM-Gate erreichen — nie mehr still im falschen Heuristik-Pfad landen.
 */
const CASES: { text: string; okKinds: string[] }[] = [
  { text: "was is mit müller offen?", okKinds: ["research"] },
  { text: "kannst mal gucken wer noch zahlen muss", okKinds: ["research"] },
  { text: "mach mal ne rechnung für schulze", okKinds: ["document_create"] },
  { text: "brauch die nummer vom meier", okKinds: ["contact_lookup"] },
  { text: "wie viele angebote laufen grad?", okKinds: ["research"] },
  { text: "welche gutschriften ham wir?", okKinds: ["research"] },
  { text: "zeig mal was überfällig is", okKinds: ["research"] },
  { text: "wer hat noch nich bezahlt?", okKinds: ["research"] },
  { text: "was steht heute an", okKinds: ["research"] },
  { text: "mahnung für müller fertig machen", okKinds: ["dunning_create"] },
  { text: "unbezahlte rechnungen?", okKinds: ["research"] },
  { text: "wo stell ich den mwst satz ein?", okKinds: ["navigation"] },
  { text: "welche leads ham wir offen?", okKinds: ["research"] },
  { text: "zeig mal meine aufgaben", okKinds: ["research"] },
  { text: "was steht im kalender an", okKinds: ["research"] },
  { text: "hab ich ungelesene mails", okKinds: ["research"] },
  { text: "wo sind die notizen", okKinds: ["navigation", "research"] },
];

describe("Umgangssprache erreicht Heuristik-korrekt oder LLM (A2.3)", () => {
  for (const c of CASES) {
    it(c.text, () => {
      const heuristic = classifyAtlasIntentHeuristic(c.text);
      const reachesLlm = shouldUseLlmIntentClassifier(c.text, heuristic);
      const heuristicCorrect = c.okKinds.includes(heuristic.kind);
      expect(
        heuristicCorrect || reachesLlm,
        `kind=${heuristic.kind} conf=${heuristic.confidence} reachesLlm=${reachesLlm}`,
      ).toBe(true);
    });
  }
});
