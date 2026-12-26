/**
 * Atlas: formatiert Recherche-Sektionen als Nutzer-Briefing.
 */

import type { AtlasDomain } from "@/lib/ai/atlas-domains";

const DOMAIN_LABEL: Record<AtlasDomain, string> = {
  overview: "Übersicht",
  projects: "Projekte",
  offers: "Angebote",
  orders: "Aufträge",
  deliveries: "Lieferungen",
  invoices: "Rechnungen",
  dunning: "Mahnungen",
  credit_notes: "Gutschriften",
  procurement: "Einkauf",
  hr: "Personal",
  files: "Dateiablage",
  crm: "CRM",
  tasks: "Aufgaben",
  notes: "Notizen",
  mail: "Mail",
  calendar: "Kalender",
  inventory: "Lager",
  documents: "Dokumente",
  receipt_scan: "Belegscan",
};

const DOMAIN_ACTION_HINT: Partial<Record<AtlasDomain, string>> = {
  offers:
    'Offene Angebote: Button „Angebot per Mail" — ich erstelle Versandtext und öffne den Mail-Composer.',
  orders:
    'Offene Aufträge: Button „Auftragsbestätigung per Mail" — ich erstelle den Text und öffne den Mail-Composer. Neu anlegen: „Lege Auftrag für [Kunde] an".',
  invoices:
    'Offene Rechnungen: Button „Zahlungserinnerung per Mail" — ich erstelle Entwurf und E-Mail-Vorbereitung.',
  dunning:
    'Mahnungen: Button „Mahnung per Mail" — ich erstelle Entwurf und E-Mail-Vorbereitung für die nächste Stufe.',
  credit_notes:
    'Gutschrift anlegen: Button „Gutschrift anlegen" oder „Erstelle Gutschrift für [Kunde]". Aus einer Rechnung heraus: Kontextmenü der Rechnung.',
  deliveries:
    'Lieferscheine: Button „Lieferschein anlegen — zu Auftrag …" öffnet das vorausgefüllte Formular.',
  projects: 'Für eine Verzugs-Zusammenfassung: „Projektverzüge zusammenfassen".',
  crm: 'Lead anlegen: Button „Lead anlegen" oder „Wie lege ich einen Lead an?".',
  tasks: 'Aufgabe anlegen: Button „Aufgabe anlegen" — Sie bestätigen Zuweisung und Fälligkeit.',
  notes: 'Notiz anlegen: Button „Notiz anlegen" öffnet das Notizbuch.',
  mail: 'E-Mail schreiben: Button „E-Mail schreiben" öffnet den Posteingang.',
  inventory: 'Artikel anlegen: Button „Artikel anlegen" öffnet die Artikelstammdaten.',
  receipt_scan: 'Beleg scannen: Button „Beleg scannen" öffnet den Belegscan — Vision bleibt dort.',
};

export function formatAtlasBriefing(
  sections: { domain: AtlasDomain; content: string }[],
  asOf: string,
): string {
  if (sections.length === 0) {
    return [
      `Stand: ${asOf}`,
      "",
      'Ich konnte zu dieser Anfrage keine Mandantendaten laden. Bitte prüfen Sie Ihre Berechtigungen oder formulieren Sie die Frage spezifischer (z. B. „offene Angebote", „Projektstatus", „Mahnungen").',
    ].join("\n");
  }

  const highlights = extractHighlights(sections);
  const actionHints = [...new Set(sections.map((s) => DOMAIN_ACTION_HINT[s.domain]).filter(Boolean))];

  const body = sections
    .map((s) => `### ${DOMAIN_LABEL[s.domain]}\n\n${markdownifySection(s.content)}`)
    .join("\n\n");

  return [
    `Stand: ${asOf}`,
    "",
    highlights,
    "",
    "---",
    "",
    body,
    "",
    "---",
    "",
    "**Was soll ich als Nächstes tun?**",
    actionHints.length > 0
      ? actionHints.map((h) => `- ${h}`).join("\n")
      : "- Nenne einen Kunden oder Bereich — ich recherchiere weiter oder erstelle Dokumente.",
  ].join("\n");
}

/** Kompakter Kontextblock fürs LLM (ohne Markdown-Aufbau). */
export function formatAtlasContextBlock(
  sections: { domain: AtlasDomain; content: string }[],
  asOf: string,
): string {
  if (sections.length === 0) return "";
  const parts = sections.map((s) => s.content);
  return `DATENKONTEXT (Stand ${asOf}):\n\n${parts.join("\n\n")}`;
}

function markdownifySection(content: string): string {
  return content
    .split("\n")
    .map((line) => {
      if (line.startsWith("- ")) return line;
      if (/^[A-ZÄÖÜ][A-ZÄÖÜ\s/()]+:/.test(line)) return `**${line}**`;
      return line;
    })
    .join("\n");
}

function extractHighlights(sections: { domain: AtlasDomain; content: string }[]): string {
  const bullets: string[] = [];

  for (const { domain, content } of sections) {
    const firstLine = content.split("\n").find((l) => l.startsWith("- "));
    const header = content.split("\n")[0] ?? "";

    if (domain === "dunning" && content.includes("| Priorität")) {
      const top = content.split("\n")[1];
      if (top) bullets.push(`**Mahnungen:** ${top.replace(/^\d+\.\s*/, "")}`);
      continue;
    }

    if (domain === "projects" && content.includes("überfällig")) {
      const ms = content.match(/- Meilenstein .+ überfällig/);
      if (ms) bullets.push(`**Projekte:** ${ms[0].slice(2)}`);
      else if (firstLine) bullets.push(`**Projekte:** ${firstLine.slice(2)}`);
      continue;
    }

    if (firstLine) {
      bullets.push(`**${DOMAIN_LABEL[domain]}:** ${firstLine.slice(2)}`);
    } else if (header) {
      bullets.push(`**${DOMAIN_LABEL[domain]}:** ${header}`);
    }
  }

  if (bullets.length === 0) return "Hier ist die aktuelle Übersicht aus Ihren Mandantendaten:";
  return ["**Auf einen Blick:**", ...bullets.map((b) => `- ${b}`)].join("\n");
}
