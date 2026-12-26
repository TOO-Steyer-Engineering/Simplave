/**
 * P2.Final: Stable, readable export filenames for compliance evidence JSON (no semantic change to payload).
 */

function alnumPrefix(id: string, len: number): string {
  return id.replace(/-/g, "").slice(0, len).toLowerCase();
}

export function buildLegalEvidenceExportFilename(params: {
  tenantId: string;
  snapshotId: string | null;
  snapshotYmd: string;
  sourceTimeWindowDays: number | null;
  adHocWindowDays?: number;
}): string {
  const t = alnumPrefix(params.tenantId, 8);
  const w = params.sourceTimeWindowDays ?? params.adHocWindowDays ?? 30;
  if (params.snapshotId) {
    const s = alnumPrefix(params.snapshotId, 8);
    return `legal_evidence_snapshot-${s}_tenant-${t}_w${w}d_${params.snapshotYmd}.json`;
  }
  return `legal_evidence_adhoc_tenant-${t}_w${w}d_${params.snapshotYmd}.json`;
}
