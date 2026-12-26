/**
 * P42s: Mention extraction and role-aware mention helpers.
 */

import type { DocumentCollaborationMentionRef, CollaborationMentionKind } from "./document-collaboration-types";

const MENTION_REGEX = /@(\w+)/g;

export function extractMentionRefs(bodyText: string): DocumentCollaborationMentionRef[] {
  const matches = bodyText.matchAll(MENTION_REGEX);
  const refs: DocumentCollaborationMentionRef[] = [];
  const seen = new Set<string>();
  for (const m of matches) {
    const label = m[1];
    if (seen.has(label)) continue;
    seen.add(label);
    const kind: CollaborationMentionKind = isRoleMention(label) ? "role" : "actor";
    refs.push({ kind, label, targetId: null });
  }
  return refs;
}

const ROLE_MENTIONS = new Set(["owner", "assignee", "reviewer", "escalation_owner", "followup_owner"]);

function isRoleMention(label: string): boolean {
  return ROLE_MENTIONS.has(label.toLowerCase());
}

export function buildMentionSuggestions(effectiveRoles: Array<{ role: string; actor: string | null }>): DocumentCollaborationMentionRef[] {
  return effectiveRoles
    .filter((r) => r.actor != null)
    .map((r) => ({ kind: "role" as const, label: r.role, targetId: null }));
}

export function countMentions(comments: Array<{ mentionedActorRefs: DocumentCollaborationMentionRef[] }>): number {
  return comments.reduce((sum, c) => sum + c.mentionedActorRefs.length, 0);
}
