/**
 * A6 — Organizational presets: same persisted envelope as personal saved views (`finance-steering-saved-views`).
 */

import type { FinanceSteeringOrgPresetScope } from "./finance-steering-org-preset-templates";
import {
  financeSteeringSingleViewQuerySignature,
  parseFinanceSteeringSavedViewPayload,
} from "./finance-steering-saved-views";

export type { FinanceSteeringOrgPresetScope } from "./finance-steering-org-preset-templates";

export type FinanceSteeringOrgPresetRowDTO = {
  id: string;
  scope: FinanceSteeringOrgPresetScope;
  name: string;
  updatedAt: string;
  createdAt: string;
  querySignature: string;
  isArchived: boolean;
  isRecommended: boolean;
  createdBySelf: boolean;
  usageApplyCount: number;
  usageLastAppliedAt: string | null;
  isArchiveCandidate: boolean;
  archiveCandidateMarkedAt: string | null;
};

type DbOrgPresetRow = {
  id: string;
  scope: string;
  name: string;
  updated_at: string;
  created_at?: string;
  query_payload: unknown;
  is_archived: boolean;
  is_recommended: boolean;
  created_by: string;
  usage_apply_count: number | null;
  usage_last_applied_at: string | null;
  is_archive_candidate: boolean | null;
  archive_candidate_marked_at: string | null;
};

export function financeSteeringOrgPresetRowFromDb(
  row: DbOrgPresetRow,
  currentUserId: string
): FinanceSteeringOrgPresetRowDTO {
  const scope: FinanceSteeringOrgPresetScope =
    row.scope === "team" ? "team" : row.scope === "tenant" ? "tenant" : "tenant";
  const q = parseFinanceSteeringSavedViewPayload(row.query_payload);
  return {
    id: row.id,
    scope,
    name: row.name,
    updatedAt: row.updated_at,
    createdAt: row.created_at || row.updated_at,
    querySignature: q ? financeSteeringSingleViewQuerySignature(q) : "",
    isArchived: row.is_archived,
    isRecommended: row.is_recommended,
    createdBySelf: row.created_by === currentUserId,
    usageApplyCount: Number(row.usage_apply_count ?? 0),
    usageLastAppliedAt: row.usage_last_applied_at ?? null,
    isArchiveCandidate: Boolean(row.is_archive_candidate),
    archiveCandidateMarkedAt: row.archive_candidate_marked_at ?? null,
  };
}

export function sortFinanceSteeringOrgPresetRows(rows: FinanceSteeringOrgPresetRowDTO[]): FinanceSteeringOrgPresetRowDTO[] {
  return [...rows].sort((a, b) => {
    if (a.isRecommended !== b.isRecommended) return a.isRecommended ? -1 : 1;
    const ta = a.usageLastAppliedAt ? Date.parse(a.usageLastAppliedAt) : 0;
    const tb = b.usageLastAppliedAt ? Date.parse(b.usageLastAppliedAt) : 0;
    if (tb !== ta) return tb - ta;
    if (b.usageApplyCount !== a.usageApplyCount) return b.usageApplyCount - a.usageApplyCount;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}
