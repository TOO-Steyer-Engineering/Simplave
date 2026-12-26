import "server-only";

import {
  EMPTY_ONBOARDING_SEQUENCES,
  resolveOnboardingSequenceFromDb,
  type OnboardingSequenceConfig,
  type OnboardingSequenceType,
} from "@/lib/sequences/prefix-suggestions";

export type OnboardingNumberSequencesPrefs = Record<
  OnboardingSequenceType,
  OnboardingSequenceConfig
>;

export function normalizeOnboardingSequences(
  sequences: Partial<Record<OnboardingSequenceType, OnboardingSequenceConfig>>,
): OnboardingNumberSequencesPrefs {
  return {
    offer: {
      prefix: String(sequences.offer?.prefix ?? "").trim(),
      includeYear: sequences.offer?.includeYear === true,
    },
    order: {
      prefix: String(sequences.order?.prefix ?? "").trim(),
      includeYear: sequences.order?.includeYear === true,
    },
    invoice: {
      prefix: String(sequences.invoice?.prefix ?? "").trim(),
      includeYear: sequences.invoice?.includeYear === true,
    },
  };
}

export function parseOnboardingSequencesPrefs(
  raw: unknown,
): OnboardingNumberSequencesPrefs | null {
  if (!raw || typeof raw !== "object") return null;

  const obj = raw as Record<string, unknown>;
  const types: OnboardingSequenceType[] = ["offer", "order", "invoice"];
  const result = { ...EMPTY_ONBOARDING_SEQUENCES };
  let hasAny = false;

  for (const type of types) {
    const entry = obj[type];
    if (!entry || typeof entry !== "object") continue;
    const row = entry as Record<string, unknown>;
    result[type] = {
      prefix: typeof row.prefix === "string" ? row.prefix.trim() : "",
      includeYear: row.includeYear === true,
    };
    hasAny = true;
  }

  return hasAny ? result : null;
}

export function loadOnboardingSequencesFromDbRows(
  rows: {
    type?: string;
    format_prefix?: string | null;
    format_infix?: string | null;
    reset_policy?: string | null;
  }[],
): OnboardingNumberSequencesPrefs {
  const saved = { ...EMPTY_ONBOARDING_SEQUENCES };

  for (const row of rows) {
    const type = row.type;
    const prefix = String(row.format_prefix ?? "").trim();
    if (type !== "offer" && type !== "order" && type !== "invoice") continue;
    if (!prefix) continue;

    const includeYear =
      String(row.format_infix ?? "").includes("{YYYY}") || row.reset_policy === "yearly";
    const resolved = resolveOnboardingSequenceFromDb(
      type as OnboardingSequenceType,
      prefix,
      includeYear,
    );
    if (resolved) saved[type] = resolved;
  }

  return saved;
}
