/**
 * Branchen-Katalog für Bautagebuch-Phasenvorlagen (projektorientierter Mittelstand).
 */

export const SITE_LOG_TEMPLATE_INDUSTRIES = [
  "general",
  "construction",
  "electrical",
  "plumbing",
  "hvac",
  "structural",
  "drywall",
  "painting",
  "mechanical",
  "plant_engineering",
  "metalwork",
  "facades",
  "roofing",
  "flooring",
  "commissioning",
  "civil_engineering",
  "insulation",
  "fire_protection",
  "landscaping",
  "scaffolding",
  "elevators",
  "security_tech",
  "building_automation",
] as const;

export type SiteLogTemplateIndustry = (typeof SITE_LOG_TEMPLATE_INDUSTRIES)[number];

export type SiteLogTemplatePresetPhase = {
  trade: string;
  phase_name: string;
  sort_order: number;
};

export type SiteLogTemplatePreset = {
  industry: SiteLogTemplateIndustry;
  nameKey: string;
  descriptionKey: string;
  phases: SiteLogTemplatePresetPhase[];
};

/** Vorauswahl-Phasen beim Anlegen einer neuen Vorlage (nach Branche). */
export const SITE_LOG_TEMPLATE_PRESETS: Record<
  SiteLogTemplateIndustry,
  SiteLogTemplatePresetPhase[]
> = {
  general: [
    { trade: "Allgemein", phase_name: "Baustelleneinrichtung", sort_order: 10 },
    { trade: "Allgemein", phase_name: "Material bereitgestellt", sort_order: 20 },
    { trade: "Allgemein", phase_name: "Arbeiten ausgeführt", sort_order: 30 },
    { trade: "Allgemein", phase_name: "Abnahme / Dokumentation", sort_order: 40 },
  ],
  construction: [
    { trade: "Bau", phase_name: "Baustelleneinrichtung", sort_order: 10 },
    { trade: "Bau", phase_name: "Rohbau", sort_order: 20 },
    { trade: "Bau", phase_name: "Ausbau", sort_order: 30 },
    { trade: "Bau", phase_name: "Technische Gewerke", sort_order: 40 },
    { trade: "Bau", phase_name: "Schlussabnahme", sort_order: 50 },
  ],
  electrical: [
    { trade: "Elektro", phase_name: "Leerrohre verlegt", sort_order: 10 },
    { trade: "Elektro", phase_name: "Kabel gezogen", sort_order: 20 },
    { trade: "Elektro", phase_name: "Verteiler verdrahtet", sort_order: 30 },
    { trade: "Elektro", phase_name: "Messung / Abnahme", sort_order: 40 },
  ],
  plumbing: [
    { trade: "Sanitär", phase_name: "Rohrleitungen verlegt", sort_order: 10 },
    { trade: "Sanitär", phase_name: "Armaturen montiert", sort_order: 20 },
    { trade: "Sanitär", phase_name: "Dichtheitsprüfung", sort_order: 30 },
  ],
  hvac: [
    { trade: "Heizung/Klima", phase_name: "Leitungsführung", sort_order: 10 },
    { trade: "Heizung/Klima", phase_name: "Geräte montiert", sort_order: 20 },
    { trade: "Heizung/Klima", phase_name: "Inbetriebnahme", sort_order: 30 },
  ],
  structural: [
    { trade: "Rohbau", phase_name: "Fundament", sort_order: 10 },
    { trade: "Rohbau", phase_name: "Mauerwerk / Beton", sort_order: 20 },
    { trade: "Rohbau", phase_name: "Geschossdecke", sort_order: 30 },
    { trade: "Rohbau", phase_name: "Rohbauabnahme", sort_order: 40 },
  ],
  drywall: [
    { trade: "Trockenbau", phase_name: "Ständerwerk", sort_order: 10 },
    { trade: "Trockenbau", phase_name: "Beplankung", sort_order: 20 },
    { trade: "Trockenbau", phase_name: "Spachteln", sort_order: 30 },
  ],
  painting: [
    { trade: "Maler", phase_name: "Grundierung", sort_order: 10 },
    { trade: "Maler", phase_name: "Anstrich", sort_order: 20 },
    { trade: "Maler", phase_name: "Endkontrolle", sort_order: 30 },
  ],
  mechanical: [
    { trade: "Maschinenbau", phase_name: "Vorfertigung", sort_order: 10 },
    { trade: "Maschinenbau", phase_name: "Montage vor Ort", sort_order: 20 },
    { trade: "Maschinenbau", phase_name: "Justage / Prüfung", sort_order: 30 },
    { trade: "Maschinenbau", phase_name: "Abnahme", sort_order: 40 },
  ],
  plant_engineering: [
    { trade: "Anlagenbau", phase_name: "Engineering / Freigabe", sort_order: 10 },
    { trade: "Anlagenbau", phase_name: "Fertigung", sort_order: 20 },
    { trade: "Anlagenbau", phase_name: "Montage", sort_order: 30 },
    { trade: "Anlagenbau", phase_name: "Inbetriebnahme", sort_order: 40 },
    { trade: "Anlagenbau", phase_name: "Produktionsfreigabe", sort_order: 50 },
  ],
  metalwork: [
    { trade: "Metallbau", phase_name: "Stahlbau / Schlosser", sort_order: 10 },
    { trade: "Metallbau", phase_name: "Schweißarbeiten", sort_order: 20 },
    { trade: "Metallbau", phase_name: "Oberflächenschutz", sort_order: 30 },
  ],
  facades: [
    { trade: "Fassade", phase_name: "Unterkonstruktion", sort_order: 10 },
    { trade: "Fassade", phase_name: "Beplankung / Verglasung", sort_order: 20 },
    { trade: "Fassade", phase_name: "Dichtheitsprüfung", sort_order: 30 },
  ],
  roofing: [
    { trade: "Dach", phase_name: "Dachstuhl / Unterkonstruktion", sort_order: 10 },
    { trade: "Dach", phase_name: "Abdichtung / Eindeckung", sort_order: 20 },
    { trade: "Dach", phase_name: "Dachdurchdringungen", sort_order: 30 },
  ],
  flooring: [
    { trade: "Boden", phase_name: "Untergrund vorbereitet", sort_order: 10 },
    { trade: "Boden", phase_name: "Estrich / Unterbau", sort_order: 20 },
    { trade: "Boden", phase_name: "Belag verlegt", sort_order: 30 },
  ],
  commissioning: [
    { trade: "IBN", phase_name: "Funktionstest", sort_order: 10 },
    { trade: "IBN", phase_name: "Dokumentation", sort_order: 20 },
    { trade: "IBN", phase_name: "Übergabe an Betrieb", sort_order: 30 },
  ],
  civil_engineering: [
    { trade: "Tiefbau", phase_name: "Erdarbeiten", sort_order: 10 },
    { trade: "Tiefbau", phase_name: "Kanalbau", sort_order: 20 },
    { trade: "Tiefbau", phase_name: "Straßenbau", sort_order: 30 },
    { trade: "Tiefbau", phase_name: "Abnahme", sort_order: 40 },
  ],
  insulation: [
    { trade: "Dämmung", phase_name: "Untergrund prüfen", sort_order: 10 },
    { trade: "Dämmung", phase_name: "Dämmstoff verlegt", sort_order: 20 },
    { trade: "Dämmung", phase_name: "Dampfsperre / Abdichtung", sort_order: 30 },
  ],
  fire_protection: [
    { trade: "Brandschutz", phase_name: "Abschottungen", sort_order: 10 },
    { trade: "Brandschutz", phase_name: "Brandschutztüren", sort_order: 20 },
    { trade: "Brandschutz", phase_name: "Beschilderung / Fluchtwege", sort_order: 30 },
    { trade: "Brandschutz", phase_name: "Abnahme", sort_order: 40 },
  ],
  landscaping: [
    { trade: "GaLaBau", phase_name: "Oberboden / Planierung", sort_order: 10 },
    { trade: "GaLaBau", phase_name: "Pflanzarbeiten", sort_order: 20 },
    { trade: "GaLaBau", phase_name: "Wege / Beläge", sort_order: 30 },
    { trade: "GaLaBau", phase_name: "Bewässerung", sort_order: 40 },
  ],
  scaffolding: [
    { trade: "Gerüstbau", phase_name: "Gerüst aufgestellt", sort_order: 10 },
    { trade: "Gerüstbau", phase_name: "Sicherungsprüfung", sort_order: 20 },
    { trade: "Gerüstbau", phase_name: "Gerüstabbau", sort_order: 30 },
  ],
  elevators: [
    { trade: "Aufzug", phase_name: "Schachtarbeiten", sort_order: 10 },
    { trade: "Aufzug", phase_name: "Einbau Anlage", sort_order: 20 },
    { trade: "Aufzug", phase_name: "TÜV / Abnahme", sort_order: 30 },
  ],
  security_tech: [
    { trade: "Sicherheit", phase_name: "Leitungsführung", sort_order: 10 },
    { trade: "Sicherheit", phase_name: "Sensoren / Kameras", sort_order: 20 },
    { trade: "Sicherheit", phase_name: "Zutrittskontrolle", sort_order: 30 },
    { trade: "Sicherheit", phase_name: "Inbetriebnahme", sort_order: 40 },
  ],
  building_automation: [
    { trade: "MSR/GLT", phase_name: "Schaltschrank / Verkabelung", sort_order: 10 },
    { trade: "MSR/GLT", phase_name: "Sensorik / Aktoren", sort_order: 20 },
    { trade: "MSR/GLT", phase_name: "Parametrierung", sort_order: 30 },
    { trade: "MSR/GLT", phase_name: "Funktionstest", sort_order: 40 },
  ],
};

export function groupTemplatesByIndustry<T extends { industry: string }>(
  templates: T[]
): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const tpl of templates) {
    const list = map.get(tpl.industry) ?? [];
    list.push(tpl);
    map.set(tpl.industry, list);
  }
  return map;
}

export function sortIndustriesForDisplay(industries: string[]): string[] {
  const order = new Map(SITE_LOG_TEMPLATE_INDUSTRIES.map((k, i) => [k, i]));
  return [...industries].sort(
    (a, b) => (order.get(a as SiteLogTemplateIndustry) ?? 99) - (order.get(b as SiteLogTemplateIndustry) ?? 99)
  );
}
