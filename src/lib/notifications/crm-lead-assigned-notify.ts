export function shouldNotifyLeadOwner(input: {
  actorUserId: string;
  previousOwnerUserId?: string | null;
  nextOwnerUserId?: string | null;
}): boolean {
  const next = input.nextOwnerUserId?.trim() || null;
  if (!next) return false;
  if (next === input.actorUserId) return false;
  const prev = input.previousOwnerUserId?.trim() || null;
  return next !== prev;
}
