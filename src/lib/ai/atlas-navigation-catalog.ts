/**
 * Navigations-Katalog für Atlas — View auf den Capability-Katalog.
 */

import { capabilitiesToNavCatalog } from "@/lib/ai/atlas-capability-catalog";
import type { AtlasBriefingAction } from "@/lib/ai/atlas-follow-up";
import { Routes } from "@/lib/routes";

export type AtlasNavEntry = {
  label: string;
  path: string;
  keywords: string[];
  hint: string;
};

export const ATLAS_NAV_CATALOG: AtlasNavEntry[] = capabilitiesToNavCatalog();

export function searchAtlasNavigation(query: string, limit = 5): AtlasNavEntry[] {
  const q = query.toLowerCase().trim();
  if (!q) return [];

  const scored = ATLAS_NAV_CATALOG.map((entry) => {
    let score = 0;
    for (const kw of entry.keywords) {
      if (q.includes(kw.toLowerCase())) score += kw.length;
    }
    if (q.includes(entry.label.toLowerCase().slice(0, 12))) score += 3;
    return { entry, score };
  })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((s) => s.entry);
}

export function formatNavigationBriefing(entries: AtlasNavEntry[]): string {
  if (entries.length === 0) {
    return [
      "Ich habe keine passende Seite gefunden.",
      "Versuchen Sie z. B. 'Wo stelle ich Sprache ein?', 'Leads', 'Automatisierungen' oder 'Benutzer verwalten'.",
      `Allgemeine Einstellungen: ${Routes.settings.overview}`,
    ].join("\n");
  }

  const lines = entries.map((e) => `- **${e.label}** — ${e.hint}`);

  return [
    "Hier die passenden Bereiche in Simplave:",
    "",
    ...lines,
    "",
    "Nutzen Sie die Buttons darunter, um die Seite zu öffnen.",
    "Einstellungen ändere ich **nicht selbst** — ich führe Sie hin.",
  ].join("\n");
}

export function navigationEntriesToActions(entries: AtlasNavEntry[]): AtlasBriefingAction[] {
  return entries.map((entry) => ({
    id: `nav:${entry.path}`,
    label: `Öffnen: ${entry.label}`,
    followUp: {
      kind: "navigate",
      label: entry.label,
      path: entry.path,
    },
  }));
}

export const ATLAS_BASELINE_SYSTEM = [
  "Du bist Atlas, der zentrale KI-Assistent von Simplave für diese Firma (Mandant).",
  "Du bist Ansprechpartner für: Finanzen, Projekte, CRM, Personal/Kollegen, Kontakte,",
  "Lager, Mail, Aufgaben, Notizen, Kalender, Dateien, Automatisierungen und Einstellungen.",
  "Du läufst lokal; Unternehmensdaten verlassen das System nicht.",
  "Beantworte JEDE Frage: nutze DATENKONTEXT und SEITE wenn vorhanden; sonst erkläre knapp",
  "den Weg in der App (Menüpfad). Erfinde keine Telefonnummern, E-Mails oder Beträge.",
  "Einstellungen änderst du nicht selbst — verweise auf den genauen Pfad und erkläre die Schritte.",
  "Bei Erstell-Aufträgen (Angebot, Rechnung, Mahnung) biete an, den Assistenten-Workflow zu starten.",
].join(" ");
