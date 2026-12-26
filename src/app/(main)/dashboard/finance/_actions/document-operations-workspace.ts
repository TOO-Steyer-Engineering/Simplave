"use server";

import { createClient } from "@/lib/database/server";
import { buildDocumentOperationsWorkspace } from "@/lib/documents/document-operations-workspace-builder";
import {
  resolveNextBestActions,
  type NextActionContext,
} from "@/lib/documents/document-operations-next-actions";
import {
  mapWorkspaceToPanelViewModel,
  type WorkspacePanelViewModel,
} from "@/lib/documents/document-operations-workspace-view-model";
import type {
  WorkspaceCompositionContext,
  OperatorStateSummary,
  WorkspaceQuickAction,
} from "@/lib/documents/document-operations-workspace-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", (await supabase.auth.getUser()).data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

export async function loadDocumentOperationsWorkspace(params: {
  documentType: string;
  documentId: string;
}): Promise<{ workspace: WorkspacePanelViewModel; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { workspace: emptyWorkspace(params.documentType, params.documentId), error: "TENANT_NOT_SET" };

  const attentionSummary = await loadAttentionSummary(supabase, tenantId, params.documentType, params.documentId);
  const context = await loadCompositionContext(supabase, tenantId, params, attentionSummary);
  const candidateActions = getCandidateQuickActions();
  const nextActionCtx: NextActionContext = {
    hasBreachedSla: attentionSummary.slaBreachCount > 0,
    hasOpenEscalation: context.hasOpenEscalation,
    hasPendingApproval: context.hasPendingApproval,
    hasActiveMajorIncident: context.hasActiveMajorIncident,
    hasActivePlaybook: context.hasActivePlaybook,
    severity: context.severity,
    ownershipState: context.ownershipState,
  };
  const nextActions = resolveNextBestActions(nextActionCtx, candidateActions);

  const quickActions: WorkspaceQuickAction[] = candidateActions.map((c) => {
    const na = nextActions.find((a) => a.id === c.id);
    return {
      id: c.id,
      actionType: c.actionType,
      labelKey: c.labelKey,
      availabilityBadge: na?.availabilityBadge ?? "available",
      blockedReasonKey: na?.blockedReason ?? null,
      requiresApproval: c.requiresApproval,
    };
  });

  const workspace = buildDocumentOperationsWorkspace({
    context,
    attentionSummary,
    quickActions,
  });

  const viewModel = mapWorkspaceToPanelViewModel(workspace, nextActions);
  return { workspace: viewModel };
}

export async function loadDocumentOperationsQuickActions(params: {
  documentType: string;
  documentId: string;
}): Promise<{ quickActions: WorkspaceQuickAction[]; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { quickActions: [], error: "TENANT_NOT_SET" };

  const attentionSummary = await loadAttentionSummary(supabase, tenantId, params.documentType, params.documentId);
  const context = await loadCompositionContext(supabase, tenantId, params, attentionSummary);
  const candidateActions = getCandidateQuickActions();
  const nextActionCtx: NextActionContext = {
    hasBreachedSla: attentionSummary.slaBreachCount > 0,
    hasOpenEscalation: context.hasOpenEscalation,
    hasPendingApproval: context.hasPendingApproval,
    hasActiveMajorIncident: context.hasActiveMajorIncident,
    hasActivePlaybook: context.hasActivePlaybook,
    severity: context.severity,
    ownershipState: context.ownershipState,
  };
  const nextActions = resolveNextBestActions(nextActionCtx, candidateActions);

  const quickActions: WorkspaceQuickAction[] = candidateActions.map((c) => {
    const na = nextActions.find((a) => a.id === c.id);
    return {
      id: c.id,
      actionType: c.actionType,
      labelKey: c.labelKey,
      availabilityBadge: na?.availabilityBadge ?? "available",
      blockedReasonKey: na?.blockedReason ?? null,
      requiresApproval: c.requiresApproval,
    };
  });

  return { quickActions };
}

async function loadAttentionSummary(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  documentType: string,
  documentId: string
): Promise<OperatorStateSummary> {
  const [escRes, appRes, slaRes] = await Promise.all([
    supabase.schema("finance").from("operation_escalations").select("id, escalation_level").eq("tenant_id", tenantId).eq("document_type", documentType).eq("document_id", documentId).eq("escalation_status", "open"),
    supabase.schema("finance").from("operation_approval_requests").select("id").eq("tenant_id", tenantId).eq("document_type", documentType).eq("document_id", documentId).eq("request_status", "open"),
    supabase.schema("finance").from("document_operational_state").select("ack_state").eq("tenant_id", tenantId).eq("document_type", documentType).eq("document_id", documentId).maybeSingle(),
  ]);

  const criticalEscalations = (escRes.data ?? []).filter((e) => (e.escalation_level ?? 0) >= 3);
  const slaState = "unknown" as "ok" | "risk" | "breach" | "unknown";

  return {
    slaRiskCount: slaState === "risk" ? 1 : 0,
    slaBreachCount: slaState === "breach" ? 1 : 0,
    unassignedCount: 0,
    criticalEscalationCount: criticalEscalations.length,
    pendingApprovalCount: appRes.data?.length ?? 0,
    activeIncidentCount: 0,
    overdueReviewActionCount: 0,
    integrityWarningCount: 0,
  };
}

async function loadCompositionContext(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  params: { documentType: string; documentId: string },
  attentionSummary: OperatorStateSummary
): Promise<WorkspaceCompositionContext> {
  const [stateRes, escRes, appRes] = await Promise.all([
    supabase.schema("finance").from("document_operational_state").select("ack_state").eq("tenant_id", tenantId).eq("document_type", params.documentType).eq("document_id", params.documentId).maybeSingle(),
    supabase.schema("finance").from("operation_escalations").select("id").eq("tenant_id", tenantId).eq("document_type", params.documentType).eq("document_id", params.documentId).eq("escalation_status", "open"),
    supabase.schema("finance").from("operation_approval_requests").select("id").eq("tenant_id", tenantId).eq("document_type", params.documentType).eq("document_id", params.documentId).eq("request_status", "open"),
  ]);

  const slaState = "unknown" as "ok" | "risk" | "breach" | "unknown";

  return {
    documentType: params.documentType,
    documentId: params.documentId,
    documentStatus: "unknown",
    severity: null,
    ownershipState: "assigned",
    slaState,
    hasActiveMajorIncident: attentionSummary.activeIncidentCount > 0,
    hasOpenEscalation: (escRes.data ?? []).length > 0,
    hasPendingApproval: (appRes.data ?? []).length > 0,
    hasActivePlaybook: false,
    userRoles: [],
  };
}

function getCandidateQuickActions(): Array<{ id: string; actionType: string; labelKey: string; requiresApproval?: boolean }> {
  return [
    { id: "approve", actionType: "approve_request", labelKey: "operationWorkspace.actions.approve", requiresApproval: false },
    { id: "escalate", actionType: "create_escalation", labelKey: "operationWorkspace.actions.escalate", requiresApproval: false },
    { id: "playbook", actionType: "launch_playbook", labelKey: "operationWorkspace.actions.playbook", requiresApproval: false },
    { id: "dismiss_esc", actionType: "escalation_dismiss", labelKey: "operationWorkspace.actions.dismissEscalation", requiresApproval: true },
  ];
}

function emptyWorkspace(documentType: string, documentId: string): WorkspacePanelViewModel {
  return {
    documentType,
    documentId,
    sections: [],
    quickActions: [],
    attentionRail: {
      slaRiskCount: 0,
      slaBreachCount: 0,
      unassignedCount: 0,
      criticalEscalationCount: 0,
      pendingApprovalCount: 0,
      activeIncidentCount: 0,
      overdueReviewActionCount: 0,
      integrityWarningCount: 0,
      hasCritical: false,
    },
    actionCenter: { nextActions: [], blockedCount: 0, availableCount: 0 },
  };
}
