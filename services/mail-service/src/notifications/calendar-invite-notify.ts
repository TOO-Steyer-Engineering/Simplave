import type pg from "pg";
import { resolveMailAccountNotifyUserIds } from "./inbound-mail-notify.js";

const RESPONDED = new Set(["accepted", "declined", "organizer", "tentative"]);

function extractEmail(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  const angled = trimmed.match(/<([^>]+)>/);
  return (angled?.[1] ?? trimmed).trim().toLowerCase() || null;
}

export function shouldNotifyCalendarInvite(input: {
  inserted: boolean;
  myResponse?: string | null;
  organizerAddress?: string | null;
  accountEmail?: string | null;
}): boolean {
  if (!input.inserted) return false;
  const response = (input.myResponse ?? "none").trim().toLowerCase() || "none";
  if (RESPONDED.has(response)) return false;
  const organizer = extractEmail(input.organizerAddress);
  const account = extractEmail(input.accountEmail);
  if (organizer && account && organizer === account) return false;
  return true;
}

export function calendarInviteCopy(subject: string | null | undefined): { title: string; body: string } {
  const label = subject?.trim() || "(kein Betreff)";
  return {
    title: "Neue Kalendereinladung",
    body: label,
  };
}

export function resolveCalendarNotifyPermissionUserIds(input: {
  calendarReadUserIds: string[];
  mailPermissionUserIds: string[];
}): string[] {
  return input.calendarReadUserIds.length > 0 ? input.calendarReadUserIds : input.mailPermissionUserIds;
}

export async function notifyCalendarInviteReceived(
  client: pg.PoolClient,
  input: {
    tenantId: string;
    accountId: string;
    eventId: string;
    subject: string | null;
    myResponse: string | null;
    organizerAddress: string | null;
  },
): Promise<number> {
  const { rows: accountRows } = await client.query<{
    created_by: string | null;
    share_with_all_users: boolean;
    email_address: string | null;
  }>(
    `SELECT created_by, share_with_all_users, email_address FROM mail.email_accounts WHERE id = $1`,
    [input.accountId],
  );
  const account = accountRows[0];
  if (!account) return 0;
  if (
    !shouldNotifyCalendarInvite({
      inserted: true,
      myResponse: input.myResponse,
      organizerAddress: input.organizerAddress,
      accountEmail: account.email_address,
    })
  ) {
    return 0;
  }

  const { rows: memberRows } = await client.query<{ user_id: string }>(
    `SELECT user_id FROM mail.email_account_members WHERE account_id = $1`,
    [input.accountId],
  );
  const { rows: calendarPermRows } = await client.query<{ user_id: string }>(
    `SELECT DISTINCT ur.user_id
       FROM public.user_roles ur
       JOIN public.role_permissions rp ON rp.role_id = ur.role_id
       JOIN public.permissions p ON p.id = rp.permission_id
      WHERE ur.tenant_id = $1
        AND p.key = 'calendar.read'`,
    [input.tenantId],
  );
  const { rows: mailPermRows } = await client.query<{ user_id: string }>(
    `SELECT DISTINCT ur.user_id
       FROM public.user_roles ur
       JOIN public.role_permissions rp ON rp.role_id = ur.role_id
       JOIN public.permissions p ON p.id = rp.permission_id
      WHERE ur.tenant_id = $1
        AND p.key IN ('mail.read', 'mail.write', 'mail.manage')`,
    [input.tenantId],
  );

  const permissionUserIds = resolveCalendarNotifyPermissionUserIds({
    calendarReadUserIds: calendarPermRows.map((r) => r.user_id),
    mailPermissionUserIds: mailPermRows.map((r) => r.user_id),
  });
  const userIds = resolveMailAccountNotifyUserIds({
    createdBy: account.created_by,
    shareWithAllUsers: Boolean(account.share_with_all_users),
    memberUserIds: memberRows.map((r) => r.user_id),
    mailPermissionUserIds: permissionUserIds,
  });
  if (userIds.length === 0) return 0;

  const copy = calendarInviteCopy(input.subject);
  const link = `/dashboard/mail/calendar`;
  let inserted = 0;
  for (const userId of userIds) {
    const { rowCount } = await client.query(
      `INSERT INTO public.hr_core_notifications
         (tenant_id, user_id, category, title, body, link, source_type, source_id)
       SELECT $1, $2, 'ACTION', $3, $4, $5, 'CALENDAR_INVITE_RECEIVED', $6::uuid
        WHERE NOT EXISTS (
          SELECT 1 FROM public.hr_core_notifications n
           WHERE n.user_id = $2 AND n.source_type = 'CALENDAR_INVITE_RECEIVED' AND n.source_id = $6::uuid
        )`,
      [input.tenantId, userId, copy.title, copy.body, link, input.eventId],
    );
    inserted += rowCount ?? 0;
  }
  return inserted;
}
