export function resolveLeaveSubmitRecipientUserIds(input: {
  managerUserId: string | null | undefined;
  hrManageUserIds: string[];
}): string[] {
  const manager = input.managerUserId?.trim() || null;
  if (manager) return [manager];
  return [...new Set(input.hrManageUserIds.filter(Boolean))];
}

export function leaveDecisionCopy(input: {
  kind: "leave" | "flextime";
  approved: boolean;
}): { title: string; body: string; category: "INFO" | "WARNING" } {
  if (input.kind === "flextime") {
    return input.approved
      ? {
          category: "INFO",
          title: "Gleitzeit genehmigt",
          body: "Dein Gleitzeitantrag wurde genehmigt.",
        }
      : {
          category: "WARNING",
          title: "Gleitzeit abgelehnt",
          body: "Dein Gleitzeitantrag wurde abgelehnt.",
        };
  }
  return input.approved
    ? {
        category: "INFO",
        title: "Urlaub genehmigt",
        body: "Dein Urlaubsantrag wurde genehmigt.",
      }
    : {
        category: "WARNING",
        title: "Urlaub abgelehnt",
        body: "Dein Urlaubsantrag wurde abgelehnt.",
      };
}

export function leaveSubmittedCopy(kind: "leave" | "flextime"): { title: string; body: string } {
  if (kind === "flextime") {
    return {
      title: "Gleitzeitantrag",
      body: "Ein Gleitzeitantrag wartet auf Freigabe.",
    };
  }
  return {
    title: "Urlaubsantrag",
    body: "Ein Urlaubsantrag wartet auf Freigabe.",
  };
}
