/** Calendar dates as YYYY-MM-DD. due must be on or after issue. */

export type DueDateValidation =
  | { ok: true }
  | { ok: false; error: "due_before_issue" };

export function assertDueOnOrAfterIssue(
  issueDate: string | null | undefined,
  dueDate: string | null | undefined,
): DueDateValidation {
  const issue = (issueDate ?? "").trim();
  const due = (dueDate ?? "").trim();
  if (!issue || !due) return { ok: true };
  if (due < issue) return { ok: false, error: "due_before_issue" };
  return { ok: true };
}

export function isDueBeforeIssue(
  issueDate: string | null | undefined,
  dueDate: string | null | undefined,
): boolean {
  return !assertDueOnOrAfterIssue(issueDate, dueDate).ok;
}
