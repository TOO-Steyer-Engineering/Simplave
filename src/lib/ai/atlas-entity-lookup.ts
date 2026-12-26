import type { AtlasBriefingAction } from "@/lib/ai/atlas-follow-up";
import type { EntityResolveResult } from "@/lib/ai/resolvers/entity-resolvers";
import type { PickOption } from "@/lib/ai/document-task-types";
import { Routes } from "@/lib/routes";

export type AtlasNamedEntityKind = "lead" | "note" | "project" | "invoice" | "file";

export type AtlasNamedEntityQuery = {
  kind: AtlasNamedEntityKind;
  query: string;
};

const STOP = /^(haben|ham|sind|offen|alle|wir|gibt|welche|was|meine|letzte|letzten|neuen|neue)$/i;

export function extractNamedEntityQuery(message: string): AtlasNamedEntityQuery | null {
  const text = message.trim();
  const patterns: { kind: AtlasNamedEntityKind; re: RegExp }[] = [
    { kind: "lead", re: /(?:öffne|oeffne|zeig(?:e)?|finde|suche).*\blead\s+(?:von\s+)?["']?(.+?)["']?\s*$/i },
    { kind: "note", re: /(?:öffne|oeffne|zeig(?:e)?|finde|suche).*\bnotiz(?:en)?\s+(?:zum?\s+|zur\s+|über\s+|ueber\s+)?["']?(.+?)["']?\s*$/i },
    { kind: "project", re: /(?:öffne|oeffne|zeig(?:e)?|finde|suche).*\bprojekt\s+["']?(.+?)["']?\s*$/i },
    {
      kind: "invoice",
      re: /(?:öffne|oeffne|zeig(?:e)?|finde|suche).*\b(?:rechnung|invoice)\s+(?:nr\.?\s*|nummer\s+)?["']?(.+?)["']?\s*$/i,
    },
    { kind: "lead", re: /\blead\s+["']([^"']{2,40})["']/i },
    { kind: "note", re: /\bnotiz\s+["']([^"']{2,40})["']/i },
    { kind: "project", re: /\bprojekt\s+["']([^"']{2,40})["']/i },
    { kind: "invoice", re: /\b(?:rechnung|invoice)\s+["']([^"']{2,40})["']/i },
    {
      kind: "file",
      re: /(?:öffne|oeffne|zeig(?:e)?|finde|suche).*\b(?:datei|dokument)\s+(?:zum?\s+|zur\s+)?["']?(.+?)["']?\s*$/i,
    },
    { kind: "file", re: /\b(?:datei|dokument)\s+["']([^"']{2,40})["']/i },
  ];
  for (const row of patterns) {
    const match = text.match(row.re);
    const query = match?.[1]?.trim();
    if (!query || STOP.test(query.split(/\s+/)[0] ?? "")) continue;
    return { kind: row.kind, query: query.replace(/[?.!]+$/, "").trim() };
  }
  return null;
}

export function pathForNamedEntity(kind: AtlasNamedEntityKind, id: string): string {
  if (kind === "lead") return Routes.crm.lead(id);
  if (kind === "note") return Routes.notes.note(id);
  if (kind === "invoice") return Routes.finance.invoice(id);
  if (kind === "file") return Routes.documentsPlatform.document(id);
  return Routes.projects.project(id);
}

export function formatEntityResolveBriefing(
  kind: AtlasNamedEntityKind,
  query: string,
  result: EntityResolveResult,
): string {
  const label =
    kind === "lead"
      ? "Lead"
      : kind === "note"
        ? "Notiz"
        : kind === "invoice"
          ? "Rechnung"
          : kind === "file"
            ? "Datei"
            : "Projekt";
  if (result.status === "resolved") {
    return `${label} „${result.label}“ gefunden. Öffnen Sie den Treffer über den Button.`;
  }
  if (result.status === "ambiguous") {
    return `Mehrere Treffer für ${label} „${query}“ — bitte einen Eintrag wählen:`;
  }
  if (result.status === "not_found") {
    return `Kein ${label} zu „${query}“ gefunden.`;
  }
  return "";
}

export function entityResolveToActions(
  kind: AtlasNamedEntityKind,
  result: EntityResolveResult,
): AtlasBriefingAction[] {
  const options: PickOption[] =
    result.status === "resolved"
      ? [{ id: result.id, label: result.label }]
      : result.status === "ambiguous"
        ? result.options
        : [];
  return options.map((opt) => ({
    id: `entity:${kind}:${opt.id}`,
    label: opt.label,
    followUp: {
      kind: "navigate",
      label: opt.label,
      path: pathForNamedEntity(kind, opt.id),
    },
  }));
}
