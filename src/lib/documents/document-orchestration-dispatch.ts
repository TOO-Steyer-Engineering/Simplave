/**
 * P42x: Maps orchestration action plans into subsystem-compatible command objects.
 * Reuses existing helpers from playbooks, escalations, notifications, responsibility, timeline, analytics.
 */

import type { OrchestrationActionPlan, OrchestrationActionType } from "./document-orchestration-types";

export type DispatchCommand = {
  actionType: OrchestrationActionType;
  subsystem: "playbook" | "escalation" | "notification" | "responsibility" | "timeline" | "analytics" | "none";
  payload: Record<string, unknown>;
  targetScope: string | null;
};

export function mapActionPlanToDispatchCommands(plan: OrchestrationActionPlan): DispatchCommand[] {
  return plan.actions.map((a) => ({
    actionType: a.actionType,
    subsystem: mapActionTypeToSubsystem(a.actionType),
    payload: a.payload,
    targetScope: a.targetScope,
  }));
}

function mapActionTypeToSubsystem(type: OrchestrationActionType): DispatchCommand["subsystem"] {
  switch (type) {
    case "launch_playbook" : return "playbook";
    case "create_escalation" : return "escalation";
    case "notify_assignee" :
    case "notify_role" : return "notification";
    case "assign_owner" : return "responsibility";
    case "add_timeline_note" : return "timeline";
    case "request_review_session_flag" :
    case "analytics_marker" : return "analytics";
    case "no_op" : return "none";
    default: return "none";
  }
}

export function canDispatchCommand(cmd: DispatchCommand): boolean {
  if (cmd.actionType === "no_op") return true;
  return cmd.subsystem !== "none";
}
