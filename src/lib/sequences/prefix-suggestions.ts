/** Vorschläge für Onboarding-Nummernkreis-Präfixe (Angebot, Auftrag, Rechnung). */

export type OnboardingSequenceType = "offer" | "order" | "invoice";

export type SequencePrefixRegionId =
  | "dach"
  | "fr"
  | "us"
  | "es"
  | "it"
  | "nl"
  | "pl"
  | "intl";

export const SEQUENCE_PREFIX_REGION_ORDER: SequencePrefixRegionId[] = [
  "dach",
  "fr",
  "us",
  "es",
  "it",
  "nl",
  "pl",
  "intl",
];

export const SEQUENCE_PREFIX_REGION_LABEL_KEYS: Record<SequencePrefixRegionId, string> = {
  dach: "firstRun.sequencePrefixRegions.dach",
  fr: "firstRun.sequencePrefixRegions.fr",
  us: "firstRun.sequencePrefixRegions.us",
  es: "firstRun.sequencePrefixRegions.es",
  it: "firstRun.sequencePrefixRegions.it",
  nl: "firstRun.sequencePrefixRegions.nl",
  pl: "firstRun.sequencePrefixRegions.pl",
  intl: "firstRun.sequencePrefixRegions.intl",
};

type SequencePrefixSuggestionDef = {
  prefix: string;
  termKey: string;
  regionId: SequencePrefixRegionId;
};

const OFFER_PREFIXES: SequencePrefixSuggestionDef[] = [
  { prefix: "ANG-", termKey: "firstRun.sequencePrefixTerms.ang", regionId: "dach" },
  { prefix: "AN-", termKey: "firstRun.sequencePrefixTerms.an", regionId: "dach" },
  { prefix: "DEV-", termKey: "firstRun.sequencePrefixTerms.dev", regionId: "fr" },
  { prefix: "DEVIS-", termKey: "firstRun.sequencePrefixTerms.devis", regionId: "fr" },
  { prefix: "QUO-", termKey: "firstRun.sequencePrefixTerms.quo", regionId: "us" },
  { prefix: "QT-", termKey: "firstRun.sequencePrefixTerms.qt", regionId: "us" },
  { prefix: "OFF-", termKey: "firstRun.sequencePrefixTerms.off", regionId: "us" },
  { prefix: "OF-", termKey: "firstRun.sequencePrefixTerms.of", regionId: "es" },
  { prefix: "PREV-", termKey: "firstRun.sequencePrefixTerms.prev", regionId: "it" },
  { prefix: "OFF-", termKey: "firstRun.sequencePrefixTerms.offNl", regionId: "nl" },
  { prefix: "PROP-", termKey: "firstRun.sequencePrefixTerms.prop", regionId: "pl" },
  { prefix: "OFFER-", termKey: "firstRun.sequencePrefixTerms.offer", regionId: "intl" },
];

const ORDER_PREFIXES: SequencePrefixSuggestionDef[] = [
  { prefix: "AUF-", termKey: "firstRun.sequencePrefixTerms.auf", regionId: "dach" },
  { prefix: "AB-", termKey: "firstRun.sequencePrefixTerms.ab", regionId: "dach" },
  { prefix: "CMD-", termKey: "firstRun.sequencePrefixTerms.cmd", regionId: "fr" },
  { prefix: "BC-", termKey: "firstRun.sequencePrefixTerms.bc", regionId: "fr" },
  { prefix: "ORD-", termKey: "firstRun.sequencePrefixTerms.ord", regionId: "us" },
  { prefix: "SO-", termKey: "firstRun.sequencePrefixTerms.so", regionId: "us" },
  { prefix: "PED-", termKey: "firstRun.sequencePrefixTerms.ped", regionId: "es" },
  { prefix: "ORD-", termKey: "firstRun.sequencePrefixTerms.ordIt", regionId: "it" },
  { prefix: "ORD-", termKey: "firstRun.sequencePrefixTerms.ordNl", regionId: "nl" },
  { prefix: "ZAM-", termKey: "firstRun.sequencePrefixTerms.zam", regionId: "pl" },
  { prefix: "ORDER-", termKey: "firstRun.sequencePrefixTerms.order", regionId: "intl" },
];

const INVOICE_PREFIXES: SequencePrefixSuggestionDef[] = [
  { prefix: "RE-", termKey: "firstRun.sequencePrefixTerms.re", regionId: "dach" },
  { prefix: "RECH-", termKey: "firstRun.sequencePrefixTerms.rech", regionId: "dach" },
  { prefix: "FAC-", termKey: "firstRun.sequencePrefixTerms.fac", regionId: "fr" },
  { prefix: "INV-", termKey: "firstRun.sequencePrefixTerms.inv", regionId: "us" },
  { prefix: "FAC-", termKey: "firstRun.sequencePrefixTerms.facEs", regionId: "es" },
  { prefix: "FATT-", termKey: "firstRun.sequencePrefixTerms.fatt", regionId: "it" },
  { prefix: "FACT-", termKey: "firstRun.sequencePrefixTerms.fact", regionId: "nl" },
  { prefix: "FV-", termKey: "firstRun.sequencePrefixTerms.fv", regionId: "pl" },
  { prefix: "INVOICE-", termKey: "firstRun.sequencePrefixTerms.invoice", regionId: "intl" },
];

const SUGGESTIONS: Record<OnboardingSequenceType, SequencePrefixSuggestionDef[]> = {
  offer: OFFER_PREFIXES,
  order: ORDER_PREFIXES,
  invoice: INVOICE_PREFIXES,
};

export type SequencePrefixOption = {
  prefix: string;
  termKey: string;
};

export type SequencePrefixOptionGroup = {
  regionId: SequencePrefixRegionId;
  labelKey: string;
  options: SequencePrefixOption[];
};

export function getSequencePrefixOptionGroups(
  type: OnboardingSequenceType,
): SequencePrefixOptionGroup[] {
  const defs = SUGGESTIONS[type];
  const byRegion = new Map<SequencePrefixRegionId, Map<string, SequencePrefixOption>>();

  for (const def of defs) {
    const regionMap = byRegion.get(def.regionId) ?? new Map<string, SequencePrefixOption>();
    if (!regionMap.has(def.prefix)) {
      regionMap.set(def.prefix, { prefix: def.prefix, termKey: def.termKey });
    }
    byRegion.set(def.regionId, regionMap);
  }

  return SEQUENCE_PREFIX_REGION_ORDER.map((regionId) => {
    const regionMap = byRegion.get(regionId) ?? new Map<string, SequencePrefixOption>();
    return {
      regionId,
      labelKey: SEQUENCE_PREFIX_REGION_LABEL_KEYS[regionId],
      options: [...regionMap.values()].sort((a, b) => a.prefix.localeCompare(b.prefix)),
    };
  }).filter((group) => group.options.length > 0);
}

/** Regionen, in denen dieses Präfix für den Dokumenttyp vorkommt (kann mehrere sein). */
export function regionsForSequencePrefix(
  type: OnboardingSequenceType,
  prefix: string,
): SequencePrefixRegionId[] {
  const trimmed = prefix.trim();
  if (!trimmed) return [];
  return [...new Set(
    SUGGESTIONS[type].filter((def) => def.prefix === trimmed).map((def) => def.regionId),
  )];
}

export type OnboardingSequenceConfig = {
  prefix: string;
  includeYear: boolean;
};

export const EMPTY_ONBOARDING_SEQUENCES: Record<OnboardingSequenceType, OnboardingSequenceConfig> = {
  offer: { prefix: "", includeYear: false },
  order: { prefix: "", includeYear: false },
  invoice: { prefix: "", includeYear: false },
};

export function isOnboardingSequencesEmpty(
  sequences: Record<OnboardingSequenceType, OnboardingSequenceConfig>,
): boolean {
  return !sequences.offer.prefix.trim() && !sequences.order.prefix.trim() && !sequences.invoice.prefix.trim();
}

/** DB-Standard aus ensureDefaultNumberSequences — nicht als Nutzerauswahl im Onboarding anzeigen. */
export const SYSTEM_ONBOARDING_SEQUENCE_DEFAULTS: Record<
  OnboardingSequenceType,
  OnboardingSequenceConfig
> = {
  offer: { prefix: "ANG-", includeYear: true },
  order: { prefix: "AUF-", includeYear: true },
  invoice: { prefix: "INV-", includeYear: true },
};

export function isSystemDefaultOnboardingSequence(
  type: OnboardingSequenceType,
  config: OnboardingSequenceConfig,
): boolean {
  const system = SYSTEM_ONBOARDING_SEQUENCE_DEFAULTS[type];
  return config.prefix === system.prefix && config.includeYear === system.includeYear;
}

/** DB-Zeile → Onboarding-UI; null wenn unverändertes Werk-Default (leeres Formular). */
export function resolveOnboardingSequenceFromDb(
  type: OnboardingSequenceType,
  prefix: string,
  includeYear: boolean,
): OnboardingSequenceConfig | null {
  const trimmedPrefix = prefix.trim();
  if (!trimmedPrefix) return null;

  const dbConfig = { prefix: trimmedPrefix, includeYear };
  if (isSystemDefaultOnboardingSequence(type, dbConfig)) return null;

  const system = SYSTEM_ONBOARDING_SEQUENCE_DEFAULTS[type];
  return {
    prefix: trimmedPrefix === system.prefix ? "" : trimmedPrefix,
    includeYear,
  };
}

/** Illustratives Präfix für die Beispielvorschau, wenn noch nichts gewählt wurde. */
export const SEQUENCE_PREFIX_SAMPLE = "ANG-";
