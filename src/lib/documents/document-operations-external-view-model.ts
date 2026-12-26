/**
 * P43d: View models for workspace cards, external session summaries, evidence lists, and state badges.
 */

import type {
  ExternalSession,
  ExternalSessionSummary,
  ExternalEvidence,
  ExternalAllowedAction,
} from "./document-operations-external-types";
import { computeExternalBadge } from "./document-operations-external-engine";

export type ExternalSessionCardViewModel = {
  id: string;
  sessionCode: string;
  status: string;
  externalPartyName: string | null;
  expiresAt: string;
  evidenceCount: number;
  hasResponse: boolean;
  badge: "active" | "responded" | "expired" | "revoked" | "closed";
  lastAccessedAt: string | null;
};

export type ExternalEvidenceRowViewModel = {
  id: string;
  attachmentReference: string;
  noteText: string | null;
  evidenceStatus: string;
  uploadedAt: string;
};

export type ExternalResponsePanelViewModel = {
  sessionCode: string;
  allowedActions: ExternalAllowedAction[];
  canSubmit: boolean;
  reasonKey: string | null;
  externalPartyName: string | null;
};

export function mapSessionToCardViewModel(session: ExternalSession, evidenceCount: number, hasResponse: boolean): ExternalSessionCardViewModel {
  const badge = computeExternalBadge(session);
  return {
    id: session.id,
    sessionCode: session.sessionCode,
    status: session.status,
    externalPartyName: session.externalPartyName,
    expiresAt: session.expiresAt,
    evidenceCount,
    hasResponse,
    badge,
    lastAccessedAt: session.lastAccessedAt,
  };
}

export function mapSessionToSummary(session: ExternalSession, evidenceCount: number, hasResponse: boolean): ExternalSessionSummary {
  return {
    id: session.id,
    sessionCode: session.sessionCode,
    status: session.status,
    externalPartyName: session.externalPartyName,
    expiresAt: session.expiresAt,
    evidenceCount,
    hasResponse,
    lastAccessedAt: session.lastAccessedAt,
  };
}

export function mapEvidenceToRowViewModel(evidence: ExternalEvidence): ExternalEvidenceRowViewModel {
  return {
    id: evidence.id,
    attachmentReference: evidence.attachmentReference,
    noteText: evidence.noteText,
    evidenceStatus: evidence.evidenceStatus,
    uploadedAt: evidence.uploadedAt,
  };
}
