"use client";

import type { ReactNode } from "react";
import { useT } from "@/i18n/useT";
import { DOCUMENT_DETAIL_SECTION_TITLE_CLASS } from "@/lib/ui/document-detail-chrome";
import type { CompanyBankCorrespondentSnapshot } from "@/lib/company/company-bank-correspondent";
import {
  getCompanyBankSelectionSourceLabel,
  type CompanyBankResolutionResult,
  type CompanyBankAccountScope,
  type CompanyBankSelectionSourceLevel,
} from "@/lib/company/company-bank-account-types";

/** Display-compatible shape from getEffectiveCompanyContext bank or CompanyBankResolutionResult. */
export type EffectiveBankCardData = Pick<
  CompanyBankResolutionResult,
  "accountLabel" | "accountHolder" | "iban" | "bic" | "bankName" | "scope" | "selectionSourceLevel"
> & {
  accountLabel: string;
  accountHolder: string;
  iban: string;
  bankName: string;
  scope: CompanyBankAccountScope;
  selectionSourceLevel: Exclude<CompanyBankSelectionSourceLevel, "missing">;
};

function maskIban(iban: string): string {
  if (!iban || iban.length < 4) return "—";
  return `…${iban.slice(-4)}`;
}

function scopeI18nKey(s: "company" | "legal_entity" | "location"): string {
  return s === "legal_entity" ? "company.banking.scope.legalEntity" : `company.banking.scope.${s}`;
}

type CorrespondentCardProps = {
  correspondent?: CompanyBankCorrespondentSnapshot | null;
  documentCurrency?: string | null;
};

export type EffectiveBankAccountCardProps =
  | ({
      resolved: CompanyBankResolutionResult | EffectiveBankCardData;
      snapshotFrozen?: boolean;
      children?: ReactNode;
    } & CorrespondentCardProps)
  | ({
      resolved: null;
      unresolvedCode?: string;
      snapshotFrozen?: boolean;
      children?: ReactNode;
    } & CorrespondentCardProps);

/** UIR-01: Reusable card displaying effective company bank for a document. */
export function EffectiveBankAccountCard(props: EffectiveBankAccountCardProps) {
  const t = useT();

  if (props.resolved === null) {
    return (
      <div className="ui-section p-4">
        <h3 className={DOCUMENT_DETAIL_SECTION_TITLE_CLASS}>
          {t("company.bank.effective.title")}
        </h3>
        <p className="mt-2 text-sm text-[var(--status-warn-fg)]">
          {t("company.bank.effective.unresolved")}
        </p>
        {props.unresolvedCode && (
          <p className="mt-1 text-xs text-[var(--shell-text-muted)]">
            {props.unresolvedCode}
          </p>
        )}
        {props.children}
      </div>
    );
  }

  const r = props.resolved;
  const sourceLabel = t(getCompanyBankSelectionSourceLabel(r.selectionSourceLevel));
  const scopeLabel = t(scopeI18nKey(r.scope));

  return (
    <div className="ui-section p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className={DOCUMENT_DETAIL_SECTION_TITLE_CLASS}>
          {t("company.bank.effective.title")}
        </h3>
        <span className="rounded bg-[var(--shell-muted-bg)] px-2 py-0.5 text-xs">
          {sourceLabel}
        </span>
        {props.snapshotFrozen && (
          <span className="ui-status ui-status--warn">
            {t("company.bank.effective.snapshotFrozen")}
          </span>
        )}
      </div>
      <dl className="mt-2 space-y-1 text-sm text-[var(--shell-text-secondary)]">
        <div>
          <span className="text-[var(--shell-text-muted)]">{t("company.bank.effective.labels.account")}:</span>{" "}
          {r.accountLabel}
        </div>
        {r.accountHolder && (
          <div>
            <span className="text-[var(--shell-text-muted)]">{t("company.bank.effective.labels.holder")}:</span>{" "}
            {r.accountHolder}
          </div>
        )}
        <div>
          <span className="text-[var(--shell-text-muted)]">{t("company.bank.effective.labels.iban")}:</span>{" "}
          <span className="font-mono">{maskIban(r.iban)}</span>
        </div>
        {r.bic && (
          <div>
            <span className="text-[var(--shell-text-muted)]">{t("company.bank.effective.labels.bic")}:</span>{" "}
            <span className="font-mono">{r.bic}</span>
          </div>
        )}
        <div>{r.bankName}</div>
        <div>
          <span className="rounded bg-[var(--color-neutral-100)] px-1.5 py-0.5 text-xs">
            {scopeLabel}
          </span>
        </div>
      </dl>
      {props.correspondent ? (
        <dl className="mt-3 space-y-1 border-t border-[var(--shell-border-subtle)] pt-3 text-sm">
          <div className="font-medium">
            {t("company.bank.effective.correspondentTitle")} ({props.correspondent.currencyCode})
          </div>
          <div>{props.correspondent.bankName}</div>
          <div>
            <span className="text-muted-foreground">SWIFT:</span>{" "}
            <span className="font-mono">{props.correspondent.swift}</span>
          </div>
          <div>
            <span className="text-muted-foreground">
              {t("company.bank.effective.labels.correspondentAccount")}:
            </span>{" "}
            <span className="font-mono">{props.correspondent.accountNumber}</span>
          </div>
        </dl>
      ) : props.documentCurrency ? (
        <p className="mt-3 text-xs text-muted-foreground">
          {t("company.bank.effective.correspondentMissing", { currency: props.documentCurrency })}
        </p>
      ) : null}
      {r.selectionSourceLevel !== "explicit" && !props.snapshotFrozen && (
        <p className="mt-2 text-xs text-[var(--shell-text-muted)]">
          {t("company.bank.effective.autoResolutionHint")}
        </p>
      )}
      {props.children}
    </div>
  );
}
