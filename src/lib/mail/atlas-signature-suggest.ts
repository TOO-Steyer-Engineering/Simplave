import {
  ATLAS_SIGNATURE_DESIGN_IDS,
  type AtlasSignatureDesign,
  type AtlasSignatureDesignId,
} from "./atlas-signature-designs";
import {
  ATLAS_SIGNATURE_FOOTER_CLASS,
  ATLAS_SIGNATURE_FOOTER_IDS,
  ensureAtlasSignatureFooterMarkup,
  type AtlasSignatureFooter,
  type AtlasSignatureFooterId,
} from "./atlas-signature-footers";
import { SIGNATURE_PLACEHOLDER_KEYS } from "./signature-placeholders";
import { sanitizeSignatureHtml } from "./signature-sanitize";

export type AtlasSignatureSuggestKind = "designs" | "footers";

export type AtlasSignatureSuggestVariant = {
  id: string;
  label?: string;
  html: string;
};

const KNOWN_PLACEHOLDERS = new Set<string>(SIGNATURE_PLACEHOLDER_KEYS);
const MAX_INSTRUCTION = 500;
const MAX_VALUE = 200;

function placeholderKeysIn(html: string): string[] {
  return [...html.matchAll(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g)].map((match) => match[1]);
}

export const ATLAS_SIGNATURE_DESIGN_JSON_SCHEMA = {
  type: "object",
  properties: {
    variants: {
      type: "array",
      minItems: 4,
      maxItems: 4,
      items: {
        type: "object",
        properties: {
          id: { type: "string", enum: [...ATLAS_SIGNATURE_DESIGN_IDS] },
          label: { type: "string" },
          html: { type: "string" },
        },
        required: ["id", "html"],
      },
    },
  },
  required: ["variants"],
} as const;

export const ATLAS_SIGNATURE_FOOTER_JSON_SCHEMA = {
  type: "object",
  properties: {
    variants: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      items: {
        type: "object",
        properties: {
          id: { type: "string", enum: [...ATLAS_SIGNATURE_FOOTER_IDS] },
          label: { type: "string" },
          html: { type: "string" },
        },
        required: ["id", "html"],
      },
    },
  },
  required: ["variants"],
} as const;

export function pickKnownPlaceholders(
  placeholders: Record<string, string>,
): Record<string, string> {
  const next: Record<string, string> = {};
  for (const key of SIGNATURE_PLACEHOLDER_KEYS) {
    const value = placeholders[key];
    if (typeof value !== "string") continue;
    next[key] = value.trim().slice(0, MAX_VALUE);
  }
  return next;
}

export function clipInstruction(instruction: string | null | undefined): string | null {
  const trimmed = instruction?.trim() ?? "";
  if (!trimmed) return null;
  return trimmed.slice(0, MAX_INSTRUCTION);
}

export function parseJsonPayload(raw: string): unknown {
  const trimmed = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  return JSON.parse(trimmed) as unknown;
}

function asVariants(parsed: unknown): AtlasSignatureSuggestVariant[] {
  if (!parsed || typeof parsed !== "object") return [];
  const list = (parsed as { variants?: unknown }).variants;
  if (!Array.isArray(list)) return [];
  const out: AtlasSignatureSuggestVariant[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const id = (item as { id?: unknown }).id;
    const html = (item as { html?: unknown }).html;
    const label = (item as { label?: unknown }).label;
    if (typeof id !== "string" || typeof html !== "string") continue;
    out.push({
      id: id.trim(),
      html,
      ...(typeof label === "string" && label.trim() ? { label: label.trim().slice(0, 48) } : {}),
    });
  }
  return out;
}

function unknownPlaceholderKeys(html: string): string[] {
  return [...new Set(placeholderKeysIn(html).filter((key) => !KNOWN_PLACEHOLDERS.has(key)))];
}

function hasKnownPlaceholder(html: string): boolean {
  return placeholderKeysIn(html).some((key) => KNOWN_PLACEHOLDERS.has(key));
}

export function normalizeDesignSuggestions(
  parsed: unknown,
  fallback: AtlasSignatureDesign[],
): AtlasSignatureDesign[] {
  const incoming = asVariants(parsed);
  return ATLAS_SIGNATURE_DESIGN_IDS.map((id, index) => {
    const base = fallback.find((item) => item.id === id) ?? fallback[index];
    const variant =
      incoming.find((item) => item.id === id) ?? incoming[index];
    const html = sanitizeSignatureHtml(variant?.html ?? "");
    if (!html || !hasKnownPlaceholder(html) || unknownPlaceholderKeys(html).length > 0) {
      return base;
    }
    return {
      id,
      labelKey: `settings.mailSignature.atlasDesigns.${id}`,
      ...(variant?.label ? { label: variant.label } : {}),
      templateHtml: html,
    };
  });
}

export function normalizeFooterSuggestions(
  parsed: unknown,
  fallback: AtlasSignatureFooter[],
): AtlasSignatureFooter[] {
  const incoming = asVariants(parsed);
  return ATLAS_SIGNATURE_FOOTER_IDS.map((id, index) => {
    const base = fallback.find((item) => item.id === id) ?? fallback[index];
    const variant =
      incoming.find((item) => item.id === id) ?? incoming[index];
    const html = sanitizeSignatureHtml(
      ensureAtlasSignatureFooterMarkup(variant?.html ?? ""),
    );
    if (!html || !html.includes(ATLAS_SIGNATURE_FOOTER_CLASS)) {
      return base;
    }
    return {
      id,
      labelKey: `settings.mailSignature.atlasFooters.${id}`,
      ...(variant?.label ? { label: variant.label } : {}),
      templateHtml: html,
    };
  });
}

function fieldLines(placeholders: Record<string, string>): string {
  return SIGNATURE_PLACEHOLDER_KEYS.map((key) => {
    const value = placeholders[key]?.trim() ?? "";
    return value ? `${key} = ${JSON.stringify(value)}` : `${key} = "" (leer, weglassen)`;
  }).join("\n");
}

export function signatureSuggestSystemPrompt(): string {
  return [
    "Du bist Atlas, der lokale Signatur-Assistent von Simplave.",
    "Du erzeugst nur Outlook-taugliches HTML: table, tr, td, p, br, img, strong, span, a.",
    "Keine Scripts, keine Webfonts, keine externen CSS-Dateien.",
    "Antworte ausschliesslich als JSON gemaess Schema.",
  ].join(" ");
}

export function signatureDesignSuggestPrompt(input: {
  placeholders: Record<string, string>;
  instruction: string | null;
  locale: string;
}): string {
  const keys = SIGNATURE_PLACEHOLDER_KEYS.map((key) => `{{${key}}}`).join(", ");
  return [
    `UI-Sprache: ${input.locale}. Labels in dieser Sprache, kurz (1-2 Woerter).`,
    "Erzeuge genau 4 visuell unterschiedliche E-Mail-Signatur-Layouts.",
    `IDs fest: ${ATLAS_SIGNATURE_DESIGN_IDS.join(", ")}.`,
    `Setze NUR diese Platzhalter 1:1 ein, niemals die Beispieldaten: ${keys}.`,
    "Leere Felder nicht als sichtbaren Text ausgeben — der Platzhalter darf in der Zeile stehen, der Renderer streicht leere Zeilen.",
    "Jedes Layout endet mit {{personal.block}}.",
    "Logo nur als <img src=\"{{brand.logoUrl}}\" alt=\"{{company.name}}\" width=\"140\">.",
    "Farbakzent nur aus {{brand.primaryColor}} bzw. der belegten Farbe.",
    input.instruction
      ? `Aenderung laut Nutzer (fuer alle vier Varianten, sie bleiben unterscheidbar): ${input.instruction}`
      : "Ohne Extra-Anweisung: klassisch, Logo links, kompakt, Farbakzent — klar unterscheidbar.",
    "Belegte Felder nur zur Orientierung (NICHT hart kodieren):\n" + fieldLines(input.placeholders),
  ].join("\n");
}

export function signatureFooterSuggestPrompt(input: {
  placeholders: Record<string, string>;
  instruction: string | null;
  locale: string;
  legalFacts: { name: string; legalName: string; country: string; businessId: string };
}): string {
  const facts = [
    `Firmenname: ${input.legalFacts.name || "(leer)"}`,
    `Rechtsform/Name: ${input.legalFacts.legalName || "(leer)"}`,
    `Land: ${input.legalFacts.country || "(leer)"}`,
    `Registriernummer/BIN: ${input.legalFacts.businessId || "(leer)"}`,
  ].join("\n");
  return [
    `UI-Sprache: ${input.locale}. Labels und Fliestext in dieser Sprache.`,
    "Erzeuge genau 3 Signatur-Disclaimer.",
    `IDs fest: ${ATLAS_SIGNATURE_FOOTER_IDS.join(", ")}.`,
    `Jedes HTML braucht ein aeusseres Element mit class=\"${ATLAS_SIGNATURE_FOOTER_CLASS}\".`,
    "Outlook-tauglich: Tabelle, duenne Trennlinie oben, 11px grau.",
    "Nur Fakten aus den Angaben unten. Nichts erfinden (keine Handelsregister, keine Steuernummern, keine Adressen, die nicht geliefert wurden).",
    "Leere Fakten weglassen, nicht als Platzhalter-Text stehen lassen.",
    "legal = nur rechtliche Hinweise. confidentiality = nur Vertraulichkeit. both = beides untereinander.",
    input.instruction
      ? `Aenderung laut Nutzer: ${input.instruction}`
      : "Ohne Extra-Anweisung: knappe, professionelle Standardtexte.",
    "Fakten:\n" + facts,
    "Belegte Felder:\n" + fieldLines(input.placeholders),
  ].join("\n");
}

export class AtlasSignatureSuggestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "AtlasSignatureSuggestError";
  }
}

export async function requestAtlasSignatureSuggest(input: {
  kind: AtlasSignatureSuggestKind;
  instruction?: string | null;
  placeholders: Record<string, string>;
  locale: string;
}): Promise<AtlasSignatureSuggestVariant[]> {
  const res = await fetch("/api/ai/mail/signature-suggest", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      kind: input.kind,
      instruction: clipInstruction(input.instruction),
      placeholders: pickKnownPlaceholders(input.placeholders),
      locale: input.locale,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    variants?: AtlasSignatureSuggestVariant[];
  };
  if (!res.ok) {
    throw new AtlasSignatureSuggestError(
      data.error ?? `HTTP ${res.status}`,
      res.status,
    );
  }
  if (!Array.isArray(data.variants) || data.variants.length === 0) {
    throw new AtlasSignatureSuggestError("empty", res.status);
  }
  return data.variants;
}
