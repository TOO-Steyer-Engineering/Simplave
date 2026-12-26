import {
  regionsForSequencePrefix,
  SYSTEM_ONBOARDING_SEQUENCE_DEFAULTS,
  type OnboardingSequenceConfig,
  type OnboardingSequenceType,
  type SequencePrefixRegionId,
} from "./prefix-suggestions";

export const REMAINING_FINANCE_SEQUENCE_TYPES = [
  "dunning",
  "credit_note",
  "delivery_note",
  "proforma_invoice",
  "receipt",
  "expense_receipt",
  "payment_confirmation",
] as const;

export type RemainingFinanceSequenceType = (typeof REMAINING_FINANCE_SEQUENCE_TYPES)[number];

export type IncludeYearConsensus = "all_true" | "all_false" | "mixed";

export type RemainingSequenceUpdate = {
  format_prefix: string;
  format_infix?: string;
  reset_policy?: "yearly" | "never";
  year?: number | null;
};

const ONBOARDING_SEQUENCE_TYPES: OnboardingSequenceType[] = ["offer", "order", "invoice"];

const REMAINING_PREFIX_PACKS: Record<
  SequencePrefixRegionId,
  Record<RemainingFinanceSequenceType, string>
> = {
  dach: {
    dunning: "MAH-",
    credit_note: "GS-",
    delivery_note: "LS-",
    proforma_invoice: "PRO-",
    receipt: "QU-",
    expense_receipt: "SP-",
    payment_confirmation: "ZB-",
  },
  us: {
    dunning: "DUN-",
    credit_note: "CN-",
    delivery_note: "DN-",
    proforma_invoice: "PI-",
    receipt: "REC-",
    expense_receipt: "EXP-",
    payment_confirmation: "PC-",
  },
  fr: {
    dunning: "REL-",
    credit_note: "AVO-",
    delivery_note: "BL-",
    proforma_invoice: "PROF-",
    receipt: "RECU-",
    expense_receipt: "NDF-",
    payment_confirmation: "PAC-",
  },
  es: {
    dunning: "REQ-",
    credit_note: "NC-",
    delivery_note: "ALB-",
    proforma_invoice: "PF-",
    receipt: "REC-",
    expense_receipt: "GAS-",
    payment_confirmation: "CP-",
  },
  it: {
    dunning: "SOL-",
    credit_note: "NC-",
    delivery_note: "DDT-",
    proforma_invoice: "PROF-",
    receipt: "RIC-",
    expense_receipt: "SPE-",
    payment_confirmation: "PAG-",
  },
  nl: {
    dunning: "AAN-",
    credit_note: "CN-",
    delivery_note: "PAK-",
    proforma_invoice: "PROF-",
    receipt: "KWIT-",
    expense_receipt: "UIT-",
    payment_confirmation: "BET-",
  },
  pl: {
    dunning: "WEZ-",
    credit_note: "KOR-",
    delivery_note: "WZ-",
    proforma_invoice: "FVP-",
    receipt: "PAR-",
    expense_receipt: "WYD-",
    payment_confirmation: "POT-",
  },
  intl: {
    dunning: "DUN-",
    credit_note: "CN-",
    delivery_note: "DN-",
    proforma_invoice: "PI-",
    receipt: "REC-",
    expense_receipt: "EXP-",
    payment_confirmation: "PC-",
  },
};

function effectivePrefix(
  type: OnboardingSequenceType,
  prefix: string | undefined,
): string {
  const trimmed = (prefix ?? "").trim();
  return trimmed || SYSTEM_ONBOARDING_SEQUENCE_DEFAULTS[type].prefix;
}

function intersectRegions(
  left: Set<SequencePrefixRegionId>,
  right: ReadonlySet<SequencePrefixRegionId>,
): Set<SequencePrefixRegionId> {
  return new Set([...left].filter((region) => right.has(region)));
}

export function inferSequenceRegion(
  sequences: Record<OnboardingSequenceType, Pick<OnboardingSequenceConfig, "prefix">>,
): SequencePrefixRegionId | null {
  const sets = ONBOARDING_SEQUENCE_TYPES.map((type) => {
    const prefix = effectivePrefix(type, sequences[type]?.prefix);
    return new Set(regionsForSequencePrefix(type, prefix));
  });

  let intersection = sets[0] ?? new Set<SequencePrefixRegionId>();
  for (const next of sets.slice(1)) {
    intersection = intersectRegions(intersection, next);
  }

  if (intersection.size !== 1) return null;
  return [...intersection][0] ?? null;
}

export function inferIncludeYearConsensus(
  sequences: Record<OnboardingSequenceType, Pick<OnboardingSequenceConfig, "includeYear">>,
): IncludeYearConsensus {
  const flags = ONBOARDING_SEQUENCE_TYPES.map((type) => sequences[type]?.includeYear === true);
  if (flags.every(Boolean)) return "all_true";
  if (flags.every((flag) => !flag)) return "all_false";
  return "mixed";
}

export function remainingFinancePrefixPack(
  region: SequencePrefixRegionId,
): Record<RemainingFinanceSequenceType, string> {
  return { ...REMAINING_PREFIX_PACKS[region] };
}

export function buildRemainingSequenceUpdates(
  region: SequencePrefixRegionId,
  yearConsensus: IncludeYearConsensus,
  currentYear: number,
): Array<{ type: RemainingFinanceSequenceType; update: RemainingSequenceUpdate }> {
  const pack = remainingFinancePrefixPack(region);
  return REMAINING_FINANCE_SEQUENCE_TYPES.map((type) => {
    const update: RemainingSequenceUpdate = { format_prefix: pack[type] };
    if (yearConsensus === "all_true") {
      update.format_infix = "{YYYY}-";
      update.reset_policy = "yearly";
      update.year = currentYear;
    } else if (yearConsensus === "all_false") {
      update.format_infix = "";
      update.reset_policy = "never";
      update.year = null;
    }
    return { type, update };
  });
}
