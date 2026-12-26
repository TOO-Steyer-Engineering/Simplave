/**
 * D13: Company Snapshot Persistence
 * Build, validate and retrieve company snapshots for legally relevant documents.
 *
 * LGD Guardrail: Snapshot-Bank stammt ausschließlich aus getEffectiveCompanyContext, das
 * nur company_bank_accounts als operative Quelle nutzt. tenant_settings.bank_* und
 * legal_entities.bank_* werden hier NICHT verwendet. Snapshot-frozen Bank übernimmt
 * zuvor aufgelöste company_bank_accounts-Daten.
 */

import { createClient } from "@/lib/database/server";
import {
  pickCorrespondentForCurrency,
} from "./company-bank-correspondent";
import { listCorrespondentsForTenant } from "./company-bank-correspondent.server";
import {
  getEffectiveCompanyContext,
  type EffectiveCompanyContextConsumer,
  type EffectiveCompanyContextResult,
} from "./effective-context";
import type {
  CompanyDefaultsIdentity,
  CompanyDefaultsHq,
  CompanyDefaultsLegalEntity,
  CompanyDefaultsBank,
  CompanyDefaultsBranding,
} from "./defaults";

export type CompanySnapshotIdentity = CompanyDefaultsIdentity;
export type CompanySnapshotHq = CompanyDefaultsHq;
export type CompanySnapshotLegalEntity = CompanyDefaultsLegalEntity;

export type CompanySnapshotTaxes = {
  vatId: string | null;
  taxNumber: string | null;
  commercialRegister: string | null;
  eori: string | null;
  businessId: string | null;
  otherTaxId: string | null;
};

export type CompanySnapshotBank = CompanyDefaultsBank;

export type CompanySnapshotRenderMeta = {
  consumer: EffectiveCompanyContextConsumer;
  mode: "live" | "snapshot";
  createdAt: string;
  legalEntityIdBasis: string | null;
};

export type CompanySnapshot = {
  version: 1;
  identity: CompanySnapshotIdentity;
  hq: CompanySnapshotHq;
  legalEntity: CompanySnapshotLegalEntity;
  taxes: CompanySnapshotTaxes;
  bank: CompanySnapshotBank;
  branding: CompanyDefaultsBranding;
  renderMeta: CompanySnapshotRenderMeta;
};

export async function buildCompanySnapshotForConsumer(input: {
  tenantId: string;
  consumer: EffectiveCompanyContextConsumer;
  legalEntityId?: string | null;
  locationId?: string | null;
  /** DBO: Explicit document-level bank override (invoice_pdf, quote_pdf, etc.) */
  bankAccountId?: string | null;
  /** Belegwährung für Korrespondenzbank-Auswahl im Snapshot */
  documentCurrencyCode?: string | null;
}): Promise<CompanySnapshot> {
  const ctx = await getEffectiveCompanyContext({
    tenantId: input.tenantId,
    consumer: input.consumer,
    legalEntityId: input.legalEntityId,
    locationId: input.locationId,
    overrideData: input.bankAccountId
      ? { bank_account_id: input.bankAccountId }
      : undefined,
  });

  const snapshot = buildSnapshotFromContext(ctx, input.consumer, input.legalEntityId ?? null);
  const accountId = snapshot.bank.id;
  if (accountId && input.documentCurrencyCode) {
    const list = await listCorrespondentsForTenant(await createClient(), input.tenantId);
    const forAccount = list
      .filter((c) => c.bankAccountId === accountId)
      .map((c) => ({
        currencyCode: c.currencyCode,
        bankName: c.bankName,
        swift: c.swift,
        accountNumber: c.accountNumber,
      }));
    snapshot.bank.correspondent = pickCorrespondentForCurrency(
      forAccount,
      input.documentCurrencyCode,
    );
  } else {
    snapshot.bank.correspondent = snapshot.bank.correspondent ?? null;
  }
  return snapshot;
}

function buildSnapshotFromContext(
  ctx: EffectiveCompanyContextResult,
  consumer: EffectiveCompanyContextConsumer,
  legalEntityIdBasis: string | null
): CompanySnapshot {
  return {
    version: 1,
    identity: { ...ctx.identity },
    hq: { ...ctx.hq },
    legalEntity: { ...ctx.legalEntity },
    taxes: {
      vatId: ctx.legalEntity.vatId,
      taxNumber: ctx.legalEntity.taxNumber,
      commercialRegister: ctx.legalEntity.commercialRegister,
      eori: ctx.legalEntity.eori,
      businessId: ctx.legalEntity.businessId,
      otherTaxId: ctx.legalEntity.otherTaxId,
    },
    bank: { ...ctx.bank },
    branding: { ...ctx.branding },
    renderMeta: {
      consumer,
      mode: ctx.mode,
      createdAt: new Date().toISOString(),
      legalEntityIdBasis,
    },
  };
}

export function validateCompanySnapshot(
  data: unknown
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!data || typeof data !== "object") {
    return { valid: false, errors: ["Snapshot is not an object."] };
  }

  const snap = data as Record<string, unknown>;

  if (snap.version !== 1) {
    errors.push("Unknown snapshot version.");
  }
  if (!snap.identity || typeof snap.identity !== "object") {
    errors.push("Missing identity block.");
  }
  if (!snap.hq || typeof snap.hq !== "object") {
    errors.push("Missing hq block.");
  }
  if (!snap.legalEntity || typeof snap.legalEntity !== "object") {
    errors.push("Missing legalEntity block.");
  }
  if (!snap.bank || typeof snap.bank !== "object") {
    errors.push("Missing bank block.");
  }
  if (!snap.renderMeta || typeof snap.renderMeta !== "object") {
    errors.push("Missing renderMeta block.");
  }

  return { valid: errors.length === 0, errors };
}

const SNAPSHOT_WARNING_KEYS = {
  noSnapshotAvailable: "company.snapshot.warnings.noSnapshotAvailable",
  legacyDocumentWithoutSnapshot: "company.snapshot.warnings.legacyDocumentWithoutSnapshot",
} as const;

export async function getSnapshotOrEffectiveContext(input: {
  tenantId: string;
  consumer: EffectiveCompanyContextConsumer;
  legalEntityId?: string | null;
  locationId?: string | null;
  /** DBO: Explicit document-level bank override; only used when source=live */
  bankAccountId?: string | null;
  persistedSnapshot?: unknown;
}): Promise<{
  snapshot: CompanySnapshot | null;
  effectiveContext: EffectiveCompanyContextResult | null;
  source: "snapshot" | "live";
  warnings: string[];
}> {
  const { persistedSnapshot, tenantId, consumer, legalEntityId, locationId, bankAccountId } = input;

  if (persistedSnapshot) {
    const validation = validateCompanySnapshot(persistedSnapshot);
    if (validation.valid) {
      return {
        snapshot: persistedSnapshot as CompanySnapshot,
        effectiveContext: null,
        source: "snapshot",
        warnings: [],
      };
    }
  }

  const ctx = await getEffectiveCompanyContext({
    tenantId,
    consumer,
    legalEntityId,
    locationId,
    overrideData: bankAccountId ? { bank_account_id: bankAccountId } : undefined,
  });

  const warnings: string[] = [];
  if (persistedSnapshot === undefined || persistedSnapshot === null) {
    warnings.push(SNAPSHOT_WARNING_KEYS.noSnapshotAvailable);
  }

  return {
    snapshot: null,
    effectiveContext: ctx,
    source: "live",
    warnings,
  };
}
