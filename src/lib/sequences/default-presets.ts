/** Default Nummernkreis-Vorlagen — entspricht Runtime-Fallbacks und DB-Seed (C-/V-/K-/ANG-/…). */

export type SequencePreset = {
  name: string;
  description: string;
  format_prefix: string;
  format_infix: string;
  padding: number;
  reset_policy: "never" | "yearly";
};

export const DEFAULT_SEQUENCE_PRESETS: Record<string, SequencePreset> = {
  customer: {
    name: "Kunden",
    description: "Automatische Kundennummern (C-00001, …)",
    format_prefix: "C-",
    format_infix: "",
    padding: 5,
    reset_policy: "never",
  },
  vendor: {
    name: "Lieferanten",
    description: "Automatische Lieferantennummern (V-00001, …)",
    format_prefix: "V-",
    format_infix: "",
    padding: 5,
    reset_policy: "never",
  },
  contact: {
    name: "Kontakte",
    description: "Automatische Kontaktnummern (K-00001, …)",
    format_prefix: "K-",
    format_infix: "",
    padding: 5,
    reset_policy: "never",
  },
  offer: {
    name: "Angebote",
    description: "Angebotsnummern (ANG-2026-00001, …)",
    format_prefix: "ANG-",
    format_infix: "{YYYY}-",
    padding: 5,
    reset_policy: "yearly",
  },
  order: {
    name: "Aufträge",
    description: "Auftragsnummern (AUF-2026-00001, …)",
    format_prefix: "AUF-",
    format_infix: "{YYYY}-",
    padding: 5,
    reset_policy: "yearly",
  },
  invoice: {
    name: "Rechnungen",
    description: "Rechnungsnummern (INV-2026-000001, …)",
    format_prefix: "INV-",
    format_infix: "{YYYY}-",
    padding: 6,
    reset_policy: "yearly",
  },
  dunning: {
    name: "Mahnungen",
    description: "Mahnungsnummern (MAH-2026-00001, …)",
    format_prefix: "MAH-",
    format_infix: "{YYYY}-",
    padding: 5,
    reset_policy: "yearly",
  },
  credit_note: {
    name: "Gutschriften",
    description: "Gutschriftnummern (GS-2026-00001, …)",
    format_prefix: "GS-",
    format_infix: "{YYYY}-",
    padding: 5,
    reset_policy: "yearly",
  },
  delivery_note: {
    name: "Lieferscheine",
    description: "Lieferscheinnummern (LS-2026-00001, …)",
    format_prefix: "LS-",
    format_infix: "{YYYY}-",
    padding: 5,
    reset_policy: "yearly",
  },
  proforma_invoice: {
    name: "Proforma-Rechnungen",
    description: "Proforma-Nummern (PRO-2026-00001, …)",
    format_prefix: "PRO-",
    format_infix: "{YYYY}-",
    padding: 5,
    reset_policy: "yearly",
  },
  receipt: {
    name: "Quittungen",
    description: "Quittungsnummern (QU-2026-00001, …)",
    format_prefix: "QU-",
    format_infix: "{YYYY}-",
    padding: 5,
    reset_policy: "yearly",
  },
  expense_receipt: {
    name: "Ausgabenbelege",
    description: "Ausgabenbelegnummern (SP-2026-00001, …)",
    format_prefix: "SP-",
    format_infix: "{YYYY}-",
    padding: 5,
    reset_policy: "yearly",
  },
  purchase_order: {
    name: "Bestellungen (Einkauf)",
    description: "Bestellnummern an Lieferanten (BE-2026-00001, …)",
    format_prefix: "BE-",
    format_infix: "{YYYY}-",
    padding: 5,
    reset_policy: "yearly",
  },
  payment_confirmation: {
    name: "Zahlungsbestätigungen",
    description: "Zahlungsbestätigungsnummern (ZB-2026-00001, …)",
    format_prefix: "ZB-",
    format_infix: "{YYYY}-",
    padding: 5,
    reset_policy: "yearly",
  },
  employee: {
    name: "Mitarbeiter",
    description: "Personalnummern (00001, …)",
    format_prefix: "",
    format_infix: "",
    padding: 5,
    reset_policy: "never",
  },
  project: {
    name: "Projekte",
    description: "Projekt-Codes (PRJ-001, …)",
    format_prefix: "PRJ-",
    format_infix: "",
    padding: 3,
    reset_policy: "never",
  },
};

export function getDefaultSequencePreset(type: string): SequencePreset | null {
  return DEFAULT_SEQUENCE_PRESETS[type] ?? null;
}
