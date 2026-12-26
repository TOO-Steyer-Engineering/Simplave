export type RepairFeedback = {
  status: "success" | "error" | "started";
  message: string;
};

/**
 * Die „Installation gestartet“-Zeile darf nicht neben dem grünen
 * Schema-Status stehen bleiben — nach Refresh war sie weg, live nicht.
 */
export function shouldShowRepairFeedbackBanner(params: {
  feedback: RepairFeedback | null;
  schemaReady: boolean;
}): boolean {
  if (!params.feedback) return false;
  if (params.feedback.status === "started" && params.schemaReady) return false;
  return true;
}

export function resolveStartedRepairFeedback(
  actionResult: RepairFeedback,
  outcome: { schemaReady: boolean; installError?: string | null },
): RepairFeedback | null {
  if (actionResult.status !== "started") return actionResult;
  if (outcome.schemaReady) return null;
  if (outcome.installError) {
    return { status: "error", message: outcome.installError };
  }
  return actionResult;
}
