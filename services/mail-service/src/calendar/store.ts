import type pg from "pg";

import { fetchPublicIcs, parseIcsEvents } from "./ics.js";
import type {
  CalendarSyncChange,
  MailProvider,
  RemoteCalendarEvent,
} from "../providers/provider.js";

type Db = pg.PoolClient;

const PALETTE = ["#107C10", "#0078D4", "#CA5010", "#8764B8", "#C239B3", "#038387", "#E3008C", "#5C2D91"];

export function calendarColorForKey(key: string): string {
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash + key.charCodeAt(i) * (i + 1)) % PALETTE.length;
  return PALETTE[hash] ?? "#107C10";
}

export async function ensureDefaultCalendar(
  client: Db,
  tenantId: string,
  accountId: string,
  folderToken: string | null,
): Promise<{ id: string; syncToken: string | null }> {
  const { rows } = await client.query<{ id: string; sync_token: string | null }>(
    `INSERT INTO mail.calendars (tenant_id, account_id, name, color, kind, is_default, sync_token)
     VALUES ($1, $2, 'Kalender', $3, 'mine', true, $4)
     ON CONFLICT (account_id) WHERE is_default AND account_id IS NOT NULL
     DO UPDATE SET sync_token = COALESCE(mail.calendars.sync_token, EXCLUDED.sync_token)
     RETURNING id, sync_token`,
    [tenantId, accountId, calendarColorForKey(accountId), folderToken],
  );
  return { id: rows[0].id, syncToken: rows[0].sync_token };
}

export async function applyCalendarChanges(
  client: Db,
  params: {
    tenantId: string;
    accountId: string | null;
    calendarId: string;
    changes: CalendarSyncChange[];
  },
): Promise<{ added: number; updated: number; deleted: number; insertedIds: Array<{ id: string; event: RemoteCalendarEvent }> }> {
  let added = 0;
  let updated = 0;
  let deleted = 0;
  const insertedIds: Array<{ id: string; event: RemoteCalendarEvent }> = [];

  for (const change of params.changes) {
    if (change.kind === "deleted") {
      const res = params.accountId
        ? await client.query(
            `DELETE FROM mail.calendar_events
              WHERE account_id = $1 AND provider_event_id = $2 AND pending_push IS NULL`,
            [params.accountId, change.providerEventId],
          )
        : await client.query(
            `DELETE FROM mail.calendar_events
              WHERE calendar_id = $1 AND provider_event_id = $2 AND pending_push IS NULL`,
            [params.calendarId, change.providerEventId],
          );
      deleted += res.rowCount ?? 0;
      continue;
    }

    const event = change.event;
    const { rows } = params.accountId
      ? await client.query<{ id: string; inserted: boolean }>(
          `INSERT INTO mail.calendar_events (
             tenant_id, account_id, calendar_id, provider_event_id, ical_uid, subject, body_html, location,
             online_meeting_url, starts_at, ends_at, all_day, organizer_address, status, my_response,
             reminder_minutes, last_synced_at
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16, now())
           ON CONFLICT (account_id, provider_event_id) WHERE provider_event_id IS NOT NULL
           DO UPDATE SET subject = EXCLUDED.subject, body_html = EXCLUDED.body_html,
             location = EXCLUDED.location, online_meeting_url = EXCLUDED.online_meeting_url,
             starts_at = EXCLUDED.starts_at, ends_at = EXCLUDED.ends_at,
             all_day = EXCLUDED.all_day, organizer_address = EXCLUDED.organizer_address,
             status = EXCLUDED.status, my_response = EXCLUDED.my_response,
             reminder_minutes = EXCLUDED.reminder_minutes, last_synced_at = now(),
             calendar_id = COALESCE(mail.calendar_events.calendar_id, EXCLUDED.calendar_id)
           WHERE mail.calendar_events.pending_push IS NULL
           RETURNING id, (xmax = 0) AS inserted`,
          [
            params.tenantId,
            params.accountId,
            params.calendarId,
            event.providerEventId,
            event.icalUid,
            event.subject,
            event.bodyHtml,
            event.location,
            event.onlineMeetingUrl,
            event.startsAt,
            event.endsAt,
            event.allDay,
            event.organizerAddress,
            event.status,
            event.myResponse,
            event.reminderMinutes,
          ],
        )
      : await client.query<{ id: string; inserted: boolean }>(
          `INSERT INTO mail.calendar_events (
             tenant_id, account_id, calendar_id, provider_event_id, ical_uid, subject, body_html, location,
             starts_at, ends_at, all_day, status, last_synced_at
           ) VALUES ($1, NULL, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'confirmed', now())
           ON CONFLICT (calendar_id, provider_event_id) WHERE calendar_id IS NOT NULL AND provider_event_id IS NOT NULL AND account_id IS NULL
           DO UPDATE SET subject = EXCLUDED.subject, body_html = EXCLUDED.body_html,
             location = EXCLUDED.location, starts_at = EXCLUDED.starts_at, ends_at = EXCLUDED.ends_at,
             all_day = EXCLUDED.all_day, last_synced_at = now()
           RETURNING id, (xmax = 0) AS inserted`,
          [
            params.tenantId,
            params.calendarId,
            event.providerEventId,
            event.icalUid,
            event.subject,
            event.bodyHtml,
            event.location,
            event.startsAt,
            event.endsAt,
            event.allDay,
          ],
        );

    if (!rows[0]) continue;
    if (rows[0].inserted) {
      added += 1;
      insertedIds.push({ id: rows[0].id, event });
    } else {
      updated += 1;
    }
    if (params.accountId) {
      await client.query(`DELETE FROM mail.calendar_attendees WHERE event_id = $1`, [rows[0].id]);
      for (const attendee of event.attendees) {
        await client.query(
          `INSERT INTO mail.calendar_attendees (tenant_id, event_id, address, name, role, response)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [params.tenantId, rows[0].id, attendee.address, attendee.name, attendee.role, attendee.response],
        );
      }
    }
  }

  return { added, updated, deleted, insertedIds };
}

type ExtraCalendar = {
  id: string;
  kind: string;
  provider_calendar_id: string | null;
  owner_email: string | null;
  sync_token: string | null;
  is_default: boolean;
};

export async function syncAccountCalendars(
  client: Db,
  provider: MailProvider,
  params: { tenantId: string; accountId: string; defaultCalendarId: string },
): Promise<{ added: number; updated: number; deleted: number; hasMore: boolean; insertedIds: Array<{ id: string; event: RemoteCalendarEvent }> }> {
  let added = 0;
  let updated = 0;
  let deleted = 0;
  let hasMore = false;
  const insertedIds: Array<{ id: string; event: RemoteCalendarEvent }> = [];

  if (provider.listCalendars) {
    try {
      const listed = await provider.listCalendars();
      for (const item of listed) {
        if (item.isDefault) {
          await client.query(
            `UPDATE mail.calendars
                SET provider_calendar_id = $2,
                    name = CASE WHEN name = 'Kalender' THEN $3 ELSE name END,
                    sync_error = NULL
              WHERE id = $1`,
            [params.defaultCalendarId, item.providerCalendarId, item.name],
          );
          continue;
        }
        await client.query(
          `INSERT INTO mail.calendars (
             tenant_id, account_id, name, color, kind, provider_calendar_id, owner_email, is_default
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,false)
           ON CONFLICT (account_id, provider_calendar_id) WHERE provider_calendar_id IS NOT NULL AND account_id IS NOT NULL
           DO UPDATE SET name = EXCLUDED.name, kind = EXCLUDED.kind, owner_email = EXCLUDED.owner_email, sync_error = NULL`,
          [
            params.tenantId,
            params.accountId,
            item.name,
            item.color,
            item.canEdit ? "mine" : "other",
            item.providerCalendarId,
            item.ownerEmail,
          ],
        );
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await client.query(`UPDATE mail.calendars SET sync_error = $2 WHERE id = $1`, [
        params.defaultCalendarId,
        message.slice(0, 500),
      ]);
    }
  }

  if (provider.listJoinedGroups) {
    try {
      const groups = await provider.listJoinedGroups();
      for (const group of groups) {
        await client.query(
          `INSERT INTO mail.calendars (
             tenant_id, account_id, name, color, kind, provider_calendar_id, owner_email, is_default
           ) VALUES ($1,$2,$3,$4,'group',$5,$6,false)
           ON CONFLICT (account_id, provider_calendar_id) WHERE provider_calendar_id IS NOT NULL AND account_id IS NOT NULL
           DO UPDATE SET name = EXCLUDED.name, owner_email = COALESCE(EXCLUDED.owner_email, mail.calendars.owner_email)`,
          [
            params.tenantId,
            params.accountId,
            group.name,
            calendarColorForKey(group.id),
            `group:${group.id}`,
            group.email,
          ],
        );
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await client.query(
        `UPDATE mail.calendars SET sync_error = $2 WHERE account_id = $1 AND kind = 'group' AND sync_error IS NULL`,
        [params.accountId, message.slice(0, 500)],
      );
    }
  }

  const { rows } = await client.query<ExtraCalendar>(
    `SELECT id, kind, provider_calendar_id, owner_email, sync_token, is_default
       FROM mail.calendars
      WHERE account_id = $1
        AND NOT (is_default AND kind = 'mine' AND provider_calendar_id IS NULL)
        AND kind IN ('mine', 'other', 'person', 'group')`,
    [params.accountId],
  );

  for (const calendar of rows) {
    if (calendar.is_default) continue;
    if (!provider.syncCalendar) continue;
    if (calendar.kind === "person" && !calendar.owner_email) continue;
    if (calendar.kind === "group" && !calendar.provider_calendar_id) continue;
    try {
      const target = calendar.kind === "person"
        ? { userEmail: calendar.owner_email }
        : calendar.kind === "group"
          ? { groupId: calendar.provider_calendar_id?.replace(/^group:/, "") ?? null }
          : { providerCalendarId: calendar.provider_calendar_id };
      const result = await provider.syncCalendar(calendar.sync_token, target);
      const applied = await applyCalendarChanges(client, {
        tenantId: params.tenantId,
        accountId: params.accountId,
        calendarId: calendar.id,
        changes: result.changes,
      });
      added += applied.added;
      updated += applied.updated;
      deleted += applied.deleted;
      insertedIds.push(...applied.insertedIds);
      await client.query(
        `UPDATE mail.calendars SET sync_token = $2, sync_error = NULL, last_synced_at = now() WHERE id = $1`,
        [calendar.id, result.syncToken],
      );
      if (result.hasMore) hasMore = true;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      // Abgelaufener Stand (410): beim nächsten Lauf komplett neu laden.
      const expired = message.includes("Graph sync token expired (410)");
      await client.query(
        `UPDATE mail.calendars SET sync_error = $2${expired ? ", sync_token = NULL" : ""} WHERE id = $1`,
        [calendar.id, message.slice(0, 500)],
      );
    }
  }

  return { added, updated, deleted, hasMore, insertedIds };
}

export async function syncIcsCalendars(client: Db, tenantId: string): Promise<void> {
  const { rows } = await client.query<{ id: string; ics_url: string }>(
    `SELECT id, ics_url FROM mail.calendars WHERE tenant_id = $1 AND kind = 'ics' AND ics_url IS NOT NULL`,
    [tenantId],
  );
  for (const calendar of rows) {
    try {
      const text = await fetchPublicIcs(calendar.ics_url);
      const events = parseIcsEvents(text);
      await applyCalendarChanges(client, {
        tenantId,
        accountId: null,
        calendarId: calendar.id,
        changes: events
          .filter((event) => event.startsAt && event.endsAt)
          .map((event) => ({
            kind: "updated" as const,
            event: {
              providerEventId: event.uid,
              icalUid: event.uid,
              subject: event.summary,
              bodyHtml: event.description,
              location: event.location,
              onlineMeetingUrl: null,
              startsAt: event.startsAt,
              endsAt: event.endsAt,
              allDay: event.allDay,
              organizerAddress: null,
              status: "confirmed" as const,
              myResponse: null,
              reminderMinutes: null,
              attendees: [],
            },
          })),
      });
      await client.query(
        `UPDATE mail.calendars SET sync_error = NULL, last_synced_at = now() WHERE id = $1`,
        [calendar.id],
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      // Abgelaufener Stand (410): beim nächsten Lauf komplett neu laden.
      const expired = message.includes("Graph sync token expired (410)");
      await client.query(
        `UPDATE mail.calendars SET sync_error = $2${expired ? ", sync_token = NULL" : ""} WHERE id = $1`,
        [calendar.id, message.slice(0, 500)],
      );
    }
  }
}
