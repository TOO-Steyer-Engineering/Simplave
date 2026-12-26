/**
 * Mailtexte für Belege (Angebot, Auftragsbestätigung, Rechnung, Mahnung, Zahlungserinnerung): Platzhalter
 * füllen, Anrede wählen und einen geänderten Text wieder in eine Vorlage zurückführen.
 */

/** „reminder“: Zahlungserinnerung als reine Mail zu einer Rechnung (Rechnungs-PDF optional im Anhang). */
export const FINANCE_MAIL_KINDS = ["offer", "order", "invoice", "reminder", "dunning", "purchase_order"] as const;
export type FinanceMailKind = (typeof FINANCE_MAIL_KINDS)[number];

export const FINANCE_MAIL_PLACEHOLDERS = [
  "anrede",
  "kunde",
  "ansprechpartner",
  "belegart",
  "nummer",
  "betreff",
  "netto",
  "brutto",
  "datum",
  "gueltig_bis",
  "faellig",
  "offen",
  "neue_frist",
  "bestellnummer",
  "absender",
  "firma",
] as const;
export type FinanceMailPlaceholder = (typeof FINANCE_MAIL_PLACEHOLDERS)[number];
export type FinanceMailValues = Partial<Record<FinanceMailPlaceholder, string>>;

export type FinanceMailText = { subject: string; body: string };
/** Gespeicherte Texte des Mandanten: `{ offer: { de: { subject, body } } }`. */
export type FinanceMailTexts = Partial<Record<FinanceMailKind, Record<string, Partial<FinanceMailText>>>>;

export function isFinanceMailKind(value: unknown): value is FinanceMailKind {
  return typeof value === "string" && (FINANCE_MAIL_KINDS as readonly string[]).includes(value);
}

/** Setzt `{platzhalter}` ein; unbekannte bleiben stehen, leere Werte werden leer. */
export function fillFinanceMailTemplate(text: string, values: FinanceMailValues): string {
  // Ein Satzteil wie „, gültig bis {gueltig_bis}“ entfällt ganz, wenn der Wert fehlt.
  let source = text;
  for (const key of FINANCE_MAIL_PLACEHOLDERS) {
    if (key in values && !(values[key] ?? "").trim()) {
      source = source.replace(new RegExp(`,[^,.;:!?\\n{}]*\\{${key}\\}`, "g"), "");
    }
  }
  // „… {nummer} zu Ihrer Bestellung {bestellnummer}“: ohne Bestellnummer entfällt der Zusatz bis zum vorigen Platzhalter.
  if ("bestellnummer" in values && !(values.bestellnummer ?? "").trim()) {
    source = source.replace(/(?<=\})[^{}\n.,;:!?–—]*\{bestellnummer\}/g, "");
  }
  const filled = source.replace(/\{([a-z_]+)\}/g, (match, key: string) =>
    (FINANCE_MAIL_PLACEHOLDERS as readonly string[]).includes(key)
      ? (values[key as FinanceMailPlaceholder] ?? "").trim()
      : match,
  );
  // Ein leerer Betreff am Zeilenende soll keinen hängenden Gedankenstrich hinterlassen.
  return filled
    .split("\n")
    .map((line) => line.replace(/\s+[–—-]\s*$/u, "").replace(/[ \t]+$/u, ""))
    .join("\n");
}

/**
 * Führt einen gefüllten Text zurück in eine Vorlage: jeder eingesetzte Wert wird wieder
 * zum Platzhalter, längste Werte zuerst. Sehr kurze Werte (z. B. „1“) bleiben Text.
 */
export function templateFromFilledText(text: string, values: FinanceMailValues): string {
  const pairs = (Object.entries(values) as [FinanceMailPlaceholder, string | undefined][])
    .map(([key, value]) => [key, (value ?? "").trim()] as const)
    .filter(([, value]) => value.length >= 3)
    .sort((a, b) => b[1].length - a[1].length);
  let out = text;
  for (const [key, value] of pairs) {
    out = out.split(value).join(`{${key}}`);
  }
  return out;
}

export type GreetingKind = "male" | "female" | "neutral";

const MALE = /^(herr|hr\.?|mr\.?|sr\.?|señor|m\.|monsieur|sig\.?|signor|dhr\.?|heer|pan|господин|г-н)$/iu;
const FEMALE = /^(frau|fr\.?|mrs\.?|ms\.?|miss|sra\.?|señora|mme\.?|madame|sig\.ra|signora|mevr\.?|mevrouw|pani|госпожа|г-жа)$/iu;

export function greetingKind(salutation: string | null | undefined): GreetingKind {
  const value = (salutation ?? "").trim();
  if (MALE.test(value)) return "male";
  if (FEMALE.test(value)) return "female";
  return "neutral";
}

/** Gespeicherter Text der Sprache, sonst Standardtext; leere Felder fallen einzeln zurück. */
export function resolveFinanceMailText(
  stored: unknown,
  kind: FinanceMailKind,
  locale: string,
  fallback: FinanceMailText,
): FinanceMailText {
  const texts = (stored && typeof stored === "object" ? stored : {}) as FinanceMailTexts;
  const entry = texts[kind]?.[locale];
  return {
    subject: entry?.subject?.trim() ? entry.subject : fallback.subject,
    body: entry?.body?.trim() ? entry.body : fallback.body,
  };
}

/** Schreibt einen Text in die gespeicherten Texte; leerer Text löscht den Eintrag (Standard gilt). */
export function withFinanceMailText(
  stored: unknown,
  kind: FinanceMailKind,
  locale: string,
  text: FinanceMailText | null,
): FinanceMailTexts {
  const texts = { ...((stored && typeof stored === "object" ? stored : {}) as FinanceMailTexts) };
  const byLocale = { ...(texts[kind] ?? {}) };
  if (!text || (!text.subject.trim() && !text.body.trim())) delete byLocale[locale];
  else byLocale[locale] = { subject: text.subject.slice(0, 300), body: text.body.slice(0, 8000) };
  if (Object.keys(byLocale).length === 0) delete texts[kind];
  else texts[kind] = byLocale;
  return texts;
}
