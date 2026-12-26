/**
 * First-Run-Onboarding: numerische Schritt-IDs (1–6) fuer URL ?step= und Deep-Links.
 * 1 Unternehmen · 2 Rechtsträger · 3 Bank · 4 Nummernkreise · 5 Limits · 6 E-Mail
 */

export const ONBOARDING_STEP_SLUGS = [
  "company",
  "legalEntity",
  "bank",
  "sequences",
  "limits",
  "mail",
] as const;

export type OnboardingStepSlug = (typeof ONBOARDING_STEP_SLUGS)[number];

export const ONBOARDING_STEP_COUNT = ONBOARDING_STEP_SLUGS.length;

export const ONBOARDING_STEPS: ReadonlyArray<{ id: number; slug: OnboardingStepSlug }> =
  ONBOARDING_STEP_SLUGS.map((slug, index) => ({ id: index + 1, slug }));

export const ONBOARDING_MAIL_STEP_ID = 6;

export function parseOnboardingStepNumber(raw: string | number | undefined | null): number | null {
  if (raw === undefined || raw === null || raw === "") return null;
  const n = typeof raw === "number" ? raw : Number.parseInt(String(raw).trim(), 10);
  if (!Number.isFinite(n) || n < 1 || n > ONBOARDING_STEP_COUNT) return null;
  return n;
}

export function onboardingStepIndexFromNumber(stepNumber: number | string | undefined | null): number {
  const parsed = parseOnboardingStepNumber(stepNumber);
  if (parsed === null) return 0;
  return parsed - 1;
}

export function onboardingStepNumberFromIndex(stepIndex: number): number {
  return Math.min(ONBOARDING_STEP_COUNT, Math.max(1, stepIndex + 1));
}

export function onboardingStepSlugFromNumber(stepNumber: number | string | undefined | null): OnboardingStepSlug | null {
  const index = onboardingStepIndexFromNumber(stepNumber);
  return ONBOARDING_STEP_SLUGS[index] ?? null;
}

export function onboardingStepSlugFromIndex(stepIndex: number): OnboardingStepSlug {
  return ONBOARDING_STEP_SLUGS[Math.min(ONBOARDING_STEP_SLUGS.length - 1, Math.max(0, stepIndex))];
}

/** Pfad inkl. ?step= fuer OAuth-Rueckleitungen und Links. */
export function onboardingPath(
  stepNumber: number,
  extraParams?: Record<string, string | undefined | null>,
): string {
  const params = new URLSearchParams();
  params.set("step", String(stepNumber));
  if (extraParams) {
    for (const [key, value] of Object.entries(extraParams)) {
      const trimmed = String(value ?? "").trim();
      if (trimmed) params.set(key, trimmed);
    }
  }
  return `/onboarding?${params.toString()}`;
}

export function onboardingPathFromIndex(stepIndex: number, extraParams?: Record<string, string | undefined | null>): string {
  return onboardingPath(onboardingStepNumberFromIndex(stepIndex), extraParams);
}

/** Grobe Fortsetzung, wenn keine ?step= in der URL steht (nach gespeicherten Daten). */
export function inferOnboardingResumeStepIndex(input: {
  hasPrimaryLegalEntity: boolean;
  hasBankAccount: boolean;
  hasSequencePrefs: boolean;
  hasMailAccount: boolean;
}): number {
  // Nach Admin-/First-Setup existiert oft schon tenants.name — das ist KEIN
  // abgeschlossener Onboarding-Schritt. Ohne primaeren Rechtstraeger immer bei
  // Unternehmen (Schritt 1) starten, damit der Assistent nicht bei Bank landet.
  if (!input.hasPrimaryLegalEntity) return 0;
  if (!input.hasBankAccount) return 2;
  if (!input.hasSequencePrefs) return 3;
  if (!input.hasMailAccount) return 4;
  return ONBOARDING_STEP_COUNT - 1;
}

export function resolveOnboardingInitialStepIndex(input: {
  stepParam?: string | null;
  forceMailStep?: boolean;
  hasPrimaryLegalEntity: boolean;
  hasBankAccount: boolean;
  hasSequencePrefs: boolean;
  hasMailAccount: boolean;
}): number {
  if (input.forceMailStep) {
    return ONBOARDING_MAIL_STEP_ID - 1;
  }
  const fromUrl = parseOnboardingStepNumber(input.stepParam);
  if (fromUrl !== null) {
    return onboardingStepIndexFromNumber(fromUrl);
  }
  return inferOnboardingResumeStepIndex(input);
}

/** Schritt in der Browser-URL setzen (ohne Navigation / State-Verlust). */
export function replaceOnboardingStepInBrowserUrl(stepIndex: number, preserveParams: string[] = []): void {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  for (const key of [...params.keys()]) {
    if (key === "step") continue;
    if (preserveParams.includes(key)) continue;
    if (key.startsWith("mail")) continue;
    params.delete(key);
  }
  params.set("step", String(onboardingStepNumberFromIndex(stepIndex)));
  const qs = params.toString();
  window.history.replaceState(null, "", qs ? `/onboarding?${qs}` : "/onboarding");
}
