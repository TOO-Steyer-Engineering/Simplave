export function shouldNotifyTaskAssignee(input: {
  actorUserId: string;
  previousAssigneeUserId?: string | null;
  nextAssigneeUserId?: string | null;
}): boolean {
  const next = input.nextAssigneeUserId?.trim() || null;
  if (!next) return false;
  if (next === input.actorUserId) return false;
  const prev = input.previousAssigneeUserId?.trim() || null;
  return next !== prev;
}
