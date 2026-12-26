/**
 * Platzhalter-Auflösung für E-Mail-Signaturen.
 *
 * Drei Schichten, die erste nicht-leere gewinnt:
 *   mail.user_signatures (Korrektur) → hr_core_employees / departments → profiles
 *
 * Rein: kein DB-Zugriff, kein server-only. Das Laden übernimmt
 * signature-data.server.ts.
 */

export type SignatureContext = {
  profile: { displayName: string | null; email: string | null; avatarUrl: string | null };
  employee: {
    firstName: string | null;
    lastName: string | null;
    jobTitle: string | null;
    phone: string | null;
  } | null;
  departmentName: string | null;
  /** NULL in einem Feld heisst: HR-Wert gilt. */
  overrides: {
    jobTitle: string | null;
    department: string | null;
    phone: string | null;
    mobile: string | null;
  } | null;
  company: {
    name: string | null;
    legalForm: string | null;
    street: string | null;
    zip: string | null;
    city: string | null;
    country: string | null;
    register: string | null;
    registrationNo: string | null;
    vatId: string | null;
    businessId: string | null;
  } | null;
  brand: { logoUrl: string | null; primaryColor: string | null };
};

/** Zeilenform von `mail.user_signatures` (snake_case wie in der Datenbank). */
export type SignatureOverridesRow = {
  job_title: string | null;
  department: string | null;
  phone: string | null;
  mobile: string | null;
};

/**
 * Bildet die DB-Zeile auf den Kontext ab.
 *
 * Bewusst explizit statt per `as`-Cast: `job_title` und `jobTitle` weichen
 * voneinander ab, die uebrigen drei Felder heissen zufaellig gleich. Ein
 * blinder Cast liess deshalb ausgerechnet die Positions-Korrektur wirkungslos,
 * ohne dass TypeScript etwas gemerkt haette.
 */
export function mapSignatureOverrides(
  row: SignatureOverridesRow | null,
): SignatureContext["overrides"] {
  if (!row) return null;
  return {
    jobTitle: row.job_title,
    department: row.department,
    phone: row.phone,
    mobile: row.mobile,
  };
}

/** Zeilenform des primaeren Rechtstraegers (snake_case wie in der Datenbank). */
export type SignatureCompanySource = {
  name: string | null;
  legal_form_code: string | null;
  legal_form_other: string | null;
  country: string | null;
  address_street: string | null;
  address_zip: string | null;
  address_city: string | null;
  address_country: string | null;
  commercial_register: string | null;
  registration_no: string | null;
  vat_id: string | null;
  business_id: string | null;
};

/** Optionaler HQ-Fallback fuer Adress- und Land-Felder. */
export type SignatureHqSource = {
  country: string | null;
  postal_code: string | null;
  city: string | null;
  street: string | null;
} | null;

/** Mandanten-Identitaet — dieselbe Quelle wie `getCompanyDefaults`. */
export type SignatureIdentitySource = {
  companyName: string | null;
  legalName: string | null;
} | null;

/**
 * Bildet Rechtstraeger + HQ + Mandant auf den Signatur-Kontext ab.
 *
 * Name: Mandant (`tenants.name`) vor Anzeigename vor Rechtstraeger —
 * der Rechtstraeger-Name bleibt oft die alte Rechtsform-Variante
 * (Example Company LLP), obwohl der Firmenname schon geaendert ist.
 * Strasse/PLZ/Ort: zuerst Sitzadresse am Rechtstraeger, sonst Hauptsitz.
 * Land: Hauptsitz und Jurisdiktion vor `address_country` — das Feld bleibt
 * oft auf einem alten Default (DE), obwohl Profil/HQ bereits KZ sind.
 */
export function mapSignatureCompany(
  entity: SignatureCompanySource | null,
  hq: SignatureHqSource,
  identity?: SignatureIdentitySource,
): SignatureContext["company"] {
  const name = firstNonEmpty(identity?.companyName, identity?.legalName, entity?.name);
  if (!entity && !name) return null;
  return {
    name,
    legalForm: firstNonEmpty(entity?.legal_form_other, entity?.legal_form_code),
    street: firstNonEmpty(entity?.address_street, hq?.street),
    zip: firstNonEmpty(entity?.address_zip, hq?.postal_code),
    city: firstNonEmpty(entity?.address_city, hq?.city),
    country: firstNonEmpty(hq?.country, entity?.country, entity?.address_country),
    register: entity?.commercial_register ?? null,
    registrationNo: entity?.registration_no ?? null,
    vatId: entity?.vat_id ?? null,
    businessId: entity?.business_id ?? null,
  };
}

/** Erste nicht-leere Angabe; sonst Leerstring. Nie undefined. */
function firstNonEmpty(...values: Array<string | null | undefined>): string {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return "";
}

export function buildSignaturePlaceholders(ctx: SignatureContext): Record<string, string> {
  const hrName = firstNonEmpty(
    [ctx.employee?.firstName, ctx.employee?.lastName].filter(Boolean).join(" "),
  );

  return {
    "user.name": firstNonEmpty(hrName, ctx.profile.displayName),
    "user.firstName": firstNonEmpty(ctx.employee?.firstName),
    "user.lastName": firstNonEmpty(ctx.employee?.lastName),
    "user.email": firstNonEmpty(ctx.profile.email),
    "user.jobTitle": firstNonEmpty(ctx.overrides?.jobTitle, ctx.employee?.jobTitle),
    "user.department": firstNonEmpty(ctx.overrides?.department, ctx.departmentName),
    "user.phone": firstNonEmpty(ctx.overrides?.phone, ctx.employee?.phone),
    // hr_core_employees hat kein Mobilfeld — nur Korrektur.
    "user.mobile": firstNonEmpty(ctx.overrides?.mobile),
    "user.avatarUrl": firstNonEmpty(ctx.profile.avatarUrl),
    "company.name": firstNonEmpty(ctx.company?.name),
    "company.legalForm": firstNonEmpty(ctx.company?.legalForm),
    "company.street": firstNonEmpty(ctx.company?.street),
    "company.zip": firstNonEmpty(ctx.company?.zip),
    "company.city": firstNonEmpty(ctx.company?.city),
    "company.country": firstNonEmpty(ctx.company?.country),
    "company.register": firstNonEmpty(ctx.company?.register),
    "company.registrationNo": firstNonEmpty(ctx.company?.registrationNo),
    "company.vatId": firstNonEmpty(ctx.company?.vatId),
    "company.businessId": firstNonEmpty(ctx.company?.businessId),
    "brand.logoUrl": firstNonEmpty(ctx.brand.logoUrl),
    "brand.primaryColor": firstNonEmpty(ctx.brand.primaryColor),
  };
}

const CHIP_VALUE_MAX = 28;

/** Chip-Text im Vorlagen-Editor: Token oder aufgeloester Wert. */
export function signaturePlaceholderChipLabel(
  key: string,
  placeholders: Record<string, string>,
  showValues: boolean,
): string {
  if (!showValues) return `{{${key}}}`;
  const value = placeholders[key]?.trim() ?? "";
  if (!value) return "—";
  if (value.length <= CHIP_VALUE_MAX) return value;
  return `${value.slice(0, CHIP_VALUE_MAX - 1)}…`;
}

/**
 * Live-Korrekturen fuer die Vorschau: leeres Feld faellt auf HR zurueck,
 * nicht auf den zuletzt gespeicherten Override.
 */
export function applySignatureFieldOverrides(
  base: Record<string, string>,
  fields: { jobTitle: string; department: string; phone: string; mobile: string },
  hrDefaults: { jobTitle: string; department: string; phone: string },
): Record<string, string> {
  return {
    ...base,
    "user.jobTitle": fields.jobTitle.trim() || hrDefaults.jobTitle,
    "user.department": fields.department.trim() || hrDefaults.department,
    "user.phone": fields.phone.trim() || hrDefaults.phone,
    "user.mobile": fields.mobile.trim(),
  };
}

/** Für die Platzhalter-Referenz im Branding-Editor. */
export const SIGNATURE_PLACEHOLDER_KEYS = [
  "user.name",
  "user.firstName",
  "user.lastName",
  "user.email",
  "user.jobTitle",
  "user.department",
  "user.phone",
  "user.mobile",
  "user.avatarUrl",
  "company.name",
  "company.legalForm",
  "company.street",
  "company.zip",
  "company.city",
  "company.country",
  "company.register",
  "company.registrationNo",
  "company.vatId",
  "company.businessId",
  "brand.logoUrl",
  "brand.primaryColor",
  "personal.block",
] as const;
