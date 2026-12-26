import { listCatalogTaxSemanticKeys } from "./party-tax-id-catalog";
import type { PartyTaxIdSlotOverride } from "./party-tax-id-profile";
import {
  resolveTaxSemanticValue,
  type PartyTaxIdValues,
} from "./party-tax-ids";

export type PartyCustomFieldEntry = {
  id: string;
  label: string;
  value: string;
};

export type PartyCustomFieldDraft = {
  id: string;
  label: string;
  value: string;
};

export const MAX_PARTY_CUSTOM_FIELDS = 20;

function newCustomFieldId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `cf-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/** Slug für Template-Keys: {{customer.custom.business_id}} */
export function partyCustomFieldSlug(label: string): string {
  const slug = label
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return slug || "field";
}

export function emptyPartyCustomFieldDraft(): PartyCustomFieldDraft {
  return { id: newCustomFieldId(), label: "", value: "" };
}

export function parsePartyCustomFields(raw: unknown): PartyCustomFieldEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: PartyCustomFieldEntry[] = [];
  for (const row of raw) {
    if (!row || typeof row !== "object") continue;
    const label = String((row as { label?: unknown }).label ?? "").trim();
    const value = String((row as { value?: unknown }).value ?? "").trim();
    if (!label && !value) continue;
    const idRaw = (row as { id?: unknown }).id;
    out.push({
      id: typeof idRaw === "string" && idRaw.trim() ? idRaw.trim() : newCustomFieldId(),
      label: label || "—",
      value,
    });
  }
  return out.slice(0, MAX_PARTY_CUSTOM_FIELDS);
}

export function partyCustomFieldsToDrafts(entries: PartyCustomFieldEntry[]): PartyCustomFieldDraft[] {
  if (entries.length === 0) return [];
  return entries.map((e) => ({ id: e.id, label: e.label, value: e.value }));
}

export function normalizePartyCustomFieldsForSave(
  drafts: PartyCustomFieldDraft[],
): PartyCustomFieldEntry[] {
  const out: PartyCustomFieldEntry[] = [];
  for (const draft of drafts) {
    const label = draft.label.trim();
    const value = draft.value.trim();
    if (!label && !value) continue;
    if (!label) continue;
    out.push({
      id: draft.id.trim() || newCustomFieldId(),
      label,
      value,
    });
    if (out.length >= MAX_PARTY_CUSTOM_FIELDS) break;
  }
  return out;
}

export function resolvePartyCustomFieldValue(
  fields: PartyCustomFieldEntry[],
  keySuffix: string,
): string {
  const key = keySuffix.trim();
  if (!key) return "";
  const byId = fields.find((f) => f.id === key);
  if (byId) return byId.value;
  const bySlug = fields.find((f) => partyCustomFieldSlug(f.label) === key);
  return bySlug?.value ?? "";
}

export type PartyVariableContext = {
  name?: string | null;
  legalName?: string | null;
  vatId?: string | null;
  taxNumber?: string | null;
  partyNumber?: string | null;
  paymentTerms?: string | null;
  customFields?: PartyCustomFieldEntry[];
  /** Steuerdomizil (ISO alpha-2) for `tax.*` / legacy vatId/taxNumber resolution. */
  taxDomicileCountryCode?: string | null;
  taxId1?: string | null;
  taxId2?: string | null;
  taxId3?: string | null;
  taxId4?: string | null;
  taxOverrides?: PartyTaxIdSlotOverride[];
};

function partyTaxIdValuesFromContext(ctx: PartyVariableContext): PartyTaxIdValues {
  return {
    tax_domicile_country_code: ctx.taxDomicileCountryCode ?? null,
    tax_id_1: ctx.taxId1 ?? null,
    tax_id_2: ctx.taxId2 ?? null,
    tax_id_3: ctx.taxId3 ?? null,
    tax_id_4: ctx.taxId4 ?? null,
  };
}

function resolveLegacyTaxAlias(
  prefix: "customer" | "vendor",
  semanticKey: "vat" | "tax_number",
  slotFallback: string | null | undefined,
  legacy: string | null | undefined,
  ctx: PartyVariableContext,
): string {
  const fromSemantic = resolveTaxSemanticValue(
    prefix,
    semanticKey,
    ctx.taxDomicileCountryCode,
    partyTaxIdValuesFromContext(ctx),
    ctx.taxOverrides ?? [],
  );
  if (fromSemantic) return fromSemantic;
  const fromSlot = slotFallback?.trim() ?? "";
  if (fromSlot) return fromSlot;
  return legacy?.trim() ?? "";
}

export function resolvePartyTemplateVariable(
  prefix: "customer" | "vendor",
  fullKey: string,
  ctx: PartyVariableContext | null | undefined,
): string {
  if (!ctx) return "";
  const base = `${prefix}.`;
  if (!fullKey.startsWith(base)) return "";

  const sub = fullKey.slice(base.length);
  if (sub === "name") return ctx.name?.trim() ?? "";
  if (sub === "legalName") return ctx.legalName?.trim() ?? "";
  if (sub === "vatId") {
    return resolveLegacyTaxAlias(prefix, "vat", ctx.taxId1, ctx.vatId, ctx);
  }
  if (sub === "taxNumber") {
    return resolveLegacyTaxAlias(prefix, "tax_number", ctx.taxId2, ctx.taxNumber, ctx);
  }
  if (sub === "partyNumber") return ctx.partyNumber?.trim() ?? "";
  if (sub === "paymentTerms") return ctx.paymentTerms?.trim() ?? "";

  if (sub.startsWith("tax.")) {
    return resolveTaxSemanticValue(
      prefix,
      sub.slice("tax.".length),
      ctx.taxDomicileCountryCode,
      partyTaxIdValuesFromContext(ctx),
      ctx.taxOverrides ?? [],
    );
  }

  if (sub.startsWith("custom.")) {
    return resolvePartyCustomFieldValue(ctx.customFields ?? [], sub.slice("custom.".length));
  }

  return "";
}

export type ListPartyTemplateKeysOptions = {
  /** Legacy JSON custom fields — slug from label. */
  fields?: PartyCustomFieldEntry[];
  /** Schema defs (`finance_plus.custom_fields.field_key`) when available. */
  schemaFieldKeys?: readonly string[];
};

/**
 * Placeholder keys for mail/document template pickers:
 * legacy vatId/taxNumber, catalog `tax.*` semantic keys (DE/SK/KZ union),
 * and `custom.<field_key>` from schema defs and/or legacy JSON fields.
 */
export function listPartyTemplatePlaceholderKeys(
  prefix: "customer" | "vendor",
  options: ListPartyTemplateKeysOptions = {},
): string[] {
  const out: string[] = [`${prefix}.vatId`, `${prefix}.taxNumber`];
  for (const semantic of listCatalogTaxSemanticKeys()) {
    out.push(`${prefix}.tax.${semantic}`);
  }

  const customKeys = new Set<string>();
  for (const raw of options.schemaFieldKeys ?? []) {
    const key = raw.trim();
    if (key) customKeys.add(key);
  }
  for (const field of options.fields ?? []) {
    customKeys.add(partyCustomFieldSlug(field.label));
  }
  for (const key of [...customKeys].sort()) {
    out.push(`${prefix}.custom.${key}`);
  }
  return out;
}

/**
 * Placeholder keys for mail/document template pickers (legacy vatId/taxNumber,
 * catalog `tax.*`, and `custom.*` from fields / schema defs).
 */
export function listPartyCustomFieldTemplateKeys(
  prefix: "customer" | "vendor",
  fields: PartyCustomFieldEntry[] = [],
  schemaFieldKeys: readonly string[] = [],
): string[] {
  return listPartyTemplatePlaceholderKeys(prefix, { fields, schemaFieldKeys });
}
