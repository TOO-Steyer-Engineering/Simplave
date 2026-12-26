export function withLinkedUserOnCreate<T extends Record<string, unknown>>(
  payload: T,
  linkUserId: string | null,
): T | (T & { user_id: string; has_login: true }) {
  if (!linkUserId) return payload;
  return { ...payload, user_id: linkUserId, has_login: true };
}
