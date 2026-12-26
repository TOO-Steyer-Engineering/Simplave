/**
 * Kontakt- und Kollegen-Suche für Atlas (reine Extraktion + Formatierung).
 */

export type AtlasContactHit = {
  kind: "colleague" | "customer_contact" | "vendor_contact" | "free_contact" | "customer" | "vendor";
  name: string;
  organization?: string;
  email?: string | null;
  phone?: string | null;
  role?: string | null;
  detailPath?: string;
};

const CONTACT_LOOKUP_RE =
  /(telefon|phone|tel\.|nummer|e-?mail|mail|kontakt|erreichen|anrufen|durchwahl|handy|mobil|whatsapp|adresse)/i;

const COLLEAGUE_RE =
  /(kollege|kollegin|kollegen|mitarbeiter|mitarbeiterin|team|vorgesetzte|chef|chefin|hr\b|personal\b)/i;

/** Listen-/Recherche-Frage zu Kontakten (nicht Einzel-Suche). */
const CONTACT_LIST_RE =
  /\b(welche|was|wie\s+viele|liste|zeig|übersicht|uebersicht|haben|mit)\b.*\b(kontakt|firmen|kunden|lieferanten|unternehmen)\b/i;

const CONTACT_LIST_RE2 =
  /\b(firmen|kunden|lieferanten|unternehmen)\b.*\b(kontakt|telefon|e-?mail|kontaktdaten|hinterlegt)\b/i;

const NUMBERED_ACTION_RE = /\b(?:zu|für|fuer|nr\.?|nummer|punkt|#)\s*\d+\b/i;

export function isContactListQuery(message: string): boolean {
  const text = message.trim();
  if (!text) return false;
  return CONTACT_LIST_RE.test(text) || CONTACT_LIST_RE2.test(text);
}

const DUNNING_CONTEXT_RE = /\b(mahnung|mahnstufe|zahlungserinnerung|mahn\w*)\b/i;

export function isContactLookupMessage(message: string): boolean {
  const text = message.trim();
  if (!text) return false;
  if (isContactListQuery(text)) return false;
  if (DUNNING_CONTEXT_RE.test(text)) return false;
  if (NUMBERED_ACTION_RE.test(text) && /(schreib|mail|mahnung|erstell|verfass|sende)/i.test(text)) {
    return false;
  }
  return CONTACT_LOOKUP_RE.test(text) || COLLEAGUE_RE.test(text);
}

const INVALID_QUERY_RE =
  /^(?:herraussuchen|raussuchen|aussuchen|suchen|finden|zeigen|zeig|bitte|den|der|die|das|mir|eine|ein|zu)$/i;

const NAME_PATTERNS = [
  /^([A-Za-zÄÖÜäöüß0-9][A-Za-zÄÖÜäöüß0-9\s.&\-]{2,60})\s+bitte\s+(?:den\s+)?kontakt/i,
  /^([A-Za-zÄÖÜäöüß0-9][A-Za-zÄÖÜäöüß0-9\s.&\-]{2,60})\s+(?:bitte\s+)?(?:den\s+)?kontakt\s+(?:her)?aus?suchen/i,
  /kontakt\s+(?:von|für|fuer|bei|zu)\s+([A-Za-zÄÖÜäöüß0-9][A-Za-zÄÖÜäöüß0-9\s.&\-]{2,60})/i,
  /(?:von|für|fuer|bei|bei der|bei dem)\s+([A-Za-zÄÖÜäöüß0-9][A-Za-zÄÖÜäöüß0-9\s.&\-]{2,60})/i,
  /(?:kunde[n]?|kontakt|kollege[n]?|mitarbeiter[in]?)\s+([A-Za-zÄÖÜäöüß0-9][A-Za-zÄÖÜäöüß0-9\s.&\-]{2,60})/i,
  /(?:wer ist|wer\s+ist)\s+([A-Za-zÄÖÜäöüß0-9][A-Za-zÄÖÜäöüß0-9\s.&\-]{2,60})\??/i,
  /^([A-Za-zÄÖÜäöüß0-9][A-Za-zÄÖÜäöüß0-9\s.&\-]{2,60})\s+(?:telefon|email|e-mail|kontakt)/i,
];

export function extractContactSearchQuery(message: string): string | null {
  const text = message.trim();
  if (!text) return null;

  for (const pattern of NAME_PATTERNS) {
    const match = text.match(pattern);
    if (match?.[1]) {
      const name = cleanContactQuery(match[1]);
      if (name.length >= 2) return name;
    }
  }

  if (isContactLookupMessage(text)) {
    const stripped = text
      .replace(CONTACT_LOOKUP_RE, "")
      .replace(COLLEAGUE_RE, "")
      .replace(/\b(welche|was|wie|bitte|zeig|mir|die|der|das|den|dem|her|aus)\b/gi, "")
      .trim();
    const cleaned = cleanContactQuery(stripped);
    if (
      cleaned.length >= 2 &&
      cleaned.length <= 60 &&
      !INVALID_QUERY_RE.test(cleaned) &&
      !/^\d+$/.test(cleaned)
    ) {
      return cleaned;
    }
  }

  return null;
}

export function formatContactDirectoryBriefing(
  companies: { name: string; kind: string; email?: string | null; phone?: string | null; path: string }[],
): string {
  if (companies.length === 0) {
    return [
      "Keine Firmen mit hinterlegten Kontaktdaten gefunden.",
      "",
      "Tipp: Kontakte unter Finanzen → Kontaktbuch pflegen: `/dashboard/finance/contacts`",
    ].join("\n");
  }

  const lines = companies.slice(0, 20).map((c, idx) => {
    const email = c.email ? ` · E-Mail: ${c.email}` : "";
    const phone = c.phone ? ` · Tel.: ${c.phone}` : "";
    return `${idx + 1}. **${c.name}** [${c.kind}]${email}${phone} → \`${c.path}\``;
  });

  return [
    `**${companies.length} Firma(en)** mit Kontaktdaten im Mandanten:`,
    "",
    ...lines,
    companies.length > 20 ? `\n… und ${companies.length - 20} weitere.` : "",
    "",
    "Für einen konkreten Kontakt: Firmenname nennen, z. B. „Kontakt von Schmidt & Partner Architekten“.",
  ]
    .filter(Boolean)
    .join("\n");
}

function cleanContactQuery(raw: string): string {
  return raw
    .trim()
    .replace(/^(?:den|dem|der|die|das)\s+/i, "")
    .replace(/[.,!?]+$/, "")
    .trim();
}

export function formatContactLookupBriefing(query: string, hits: AtlasContactHit[]): string {
  if (hits.length === 0) {
    return [
      `Keine Kontakte oder Kollegen zu "**${query}**" gefunden.`,
      "",
      "Tipps:",
      "- Vollständigen Namen oder Firmennamen prüfen",
      `- Externe Kontakte: Kontaktbuch unter /dashboard/finance/contacts`,
      `- Kollegen: HR unter /dashboard/hr/hr-core-employees`,
    ].join("\n");
  }

  const lines = hits.slice(0, 8).map((h) => {
    const org = h.organization ? ` (${h.organization})` : "";
    const role = h.role ? ` · ${h.role}` : "";
    const email = h.email ? ` · E-Mail: ${h.email}` : "";
    const phone = h.phone ? ` · Tel.: ${h.phone}` : "";
    const kind =
      h.kind === "colleague"
        ? "Kollege/in"
        : h.kind === "customer_contact" || h.kind === "customer"
          ? "Kunde"
          : h.kind === "vendor_contact" || h.kind === "vendor"
            ? "Lieferant"
            : "Kontakt";
    const path = h.detailPath ? ` → \`${h.detailPath}\`` : "";
    return `- **${h.name}**${org} [${kind}]${role}${email}${phone}${path}`;
  });

  return [
    `Kontakte zu "**${query}**":`,
    "",
    ...lines,
    hits.length > 8 ? `\n… und ${hits.length - 8} weitere Treffer.` : "",
    "",
    "Daten stammen aus dem Mandanten (RLS-gefiltert). Für Anruf/E-Mail bitte im Kontaktbuch prüfen.",
  ]
    .filter(Boolean)
    .join("\n");
}

export function formatContactContextBlock(hits: AtlasContactHit[]): string {
  if (hits.length === 0) return "KONTAKTE: keine Treffer.";
  const lines = hits.slice(0, 10).map((h) => {
    const parts = [h.name, h.organization, h.email, h.phone, h.role].filter(Boolean);
    return `- [${h.kind}] ${parts.join(" | ")}`;
  });
  return ["KONTAKTE / KOLLEGEN:", ...lines].join("\n");
}
