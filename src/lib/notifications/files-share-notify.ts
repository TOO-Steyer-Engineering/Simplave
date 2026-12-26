export function shouldNotifyFileShareRecipient(input: {
  actorUserId: string;
  recipientUserId?: string | null;
}): boolean {
  const recipient = input.recipientUserId?.trim() || null;
  if (!recipient) return false;
  return recipient !== input.actorUserId;
}
