export function mergePaymentNotificationRecipients(
  actorUserId: string,
  writers: string[],
  managers: string[],
): string[] {
  return [...new Set([actorUserId, ...writers, ...managers].filter(Boolean))];
}
