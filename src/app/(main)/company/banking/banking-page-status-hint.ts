import type { CompanyBankDropReadinessResult } from "@/lib/company/company-bank-drop-readiness";
import type { BankingStatusPayload } from "./actions";

export type BankingPageStatusHint = {
  title: string;
  body: string;
  tone: "amber" | "rose";
};

type Translate = (key: string) => string;

function buildBankingStatusLines(status: BankingStatusPayload, t: Translate): string[] {
  const { status: s, activeCount, reviewOpenCount } = status;
  if (s === "ok") return [];

  if (s === "warning_no_company_primary") {
    return [
      `${t("company.banking.status.warningNoCompanyPrimary")} (${activeCount} ${t("company.banking.status.activeLabel")})`,
      t("company.banking.status.ctaSetPrimary"),
    ];
  }
  if (s === "warning_review_open") {
    return [
      `${t("company.banking.status.warningReviewOpen")} (${reviewOpenCount} ${t("company.banking.status.reviewLabel")})`,
      t("company.banking.status.ctaReview"),
    ];
  }
  if (s === "warning_inactive_only") {
    return [t("company.banking.status.warningInactiveOnly"), t("company.banking.status.ctaActivate")];
  }
  if (s === "error_no_resolvable") {
    return [t("company.banking.status.errorNoResolvable"), t("company.banking.status.ctaAddAccount")];
  }
  return [];
}

function buildDropReadinessLines(result: CompanyBankDropReadinessResult, t: Translate): string[] {
  if (result.status === "go") return [];

  const lines: string[] = [];
  const statusLabel =
    result.status === "warning"
      ? t("company.banking.dropReadiness.warning")
      : t("company.banking.dropReadiness.blocked");
  lines.push(`${statusLabel}: ${result.summary}`);
  lines.push(
    `${t("company.banking.dropReadiness.reviewsOpen")}: ${result.counts.reviewsOpen}`,
    `${t("company.banking.dropReadiness.tenantsWithoutPrimary")}: ${result.counts.tenantsWithoutPrimary}`,
  );

  const blockingChecks = result.checks.filter((c) => !c.passed && c.severity === "blocker");
  const warningChecks = result.checks.filter((c) => !c.passed && c.severity === "warning");

  if (blockingChecks.length > 0) {
    lines.push(
      `${t("company.banking.dropReadiness.blockingChecks")}: ${blockingChecks
        .map((c) => (c.detail ? `${c.message} (${c.detail})` : c.message))
        .join("; ")}`,
    );
  }
  if (warningChecks.length > 0 && result.status !== "blocked") {
    lines.push(
      `${t("company.banking.dropReadiness.warnings")}: ${warningChecks
        .map((c) => (c.detail ? `${c.message} (${c.detail})` : c.message))
        .join("; ")}`,
    );
  }
  if (result.nextSteps.length > 0) {
    lines.push(`${t("company.banking.dropReadiness.nextSteps")}: ${result.nextSteps.join(" · ")}`);
  }

  return lines;
}

export function buildBankingPageStatusHint(
  bankingStatus: BankingStatusPayload,
  dropReadinessResult: CompanyBankDropReadinessResult | undefined,
  t: Translate,
): BankingPageStatusHint | null {
  const lines = [
    ...buildBankingStatusLines(bankingStatus, t),
    ...(dropReadinessResult ? buildDropReadinessLines(dropReadinessResult, t) : []),
  ];
  if (lines.length === 0) return null;

  const tone: "amber" | "rose" =
    bankingStatus.status === "error_no_resolvable" || dropReadinessResult?.status === "blocked"
      ? "rose"
      : "amber";

  return {
    title: t("company.banking.status.sectionTitle"),
    body: lines.join("\n\n"),
    tone,
  };
}
